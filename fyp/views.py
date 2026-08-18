from django.shortcuts import render, redirect
from django.contrib import messages
from django.contrib.auth.models import User
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.tokens import default_token_generator
from django.template.loader import render_to_string
from django.http import JsonResponse
from .dbModels import *
from django.core.files.storage import default_storage
import time, ast, os
from django.core.paginator import Paginator
from  django_ratelimit.decorators import ratelimit
from django.core.exceptions import PermissionDenied

import requests

URL_DETECTOR_API_LINK = "https://phishingmodel-production.up.railway.app/scan-url"
VOICE_DETECTOR_API_LINK = "https://aivoicedetector-production.up.railway.app/scan-voice"


def format_number(n):
    thresholds = [
        (1_000_000, 'M'),
        (1_000,     'k')]
    
    for divisor, suffix in thresholds:
        if n >= divisor:
            value = n / divisor
            return f"{value:.2f}".rstrip('0').rstrip('.') + suffix
    
    return int(n)

def send_mail(user, email, type):
        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        link = f"https://verisafe.up.railway.app/activate/{uid}/{token}/"

        if type == "verification":
            message = render_to_string('activation_email.html', {
                'user': user,
                'link': link})
            subject = "Activate your VeriSafe account"
            
        if type == "reset":
            message = render_to_string('password_reset_email.html', {
            'user': user,
            'link': link,
            })
            subject = "Reset your VeriSafe password"

        url = "https://api.brevo.com/v3/smtp/email"
        headers = {
            "accept": "application/json",
            "api-key": os.environ.get("BREVO_API_KEY"),
            "content-type": "application/json"
        }

        payload = {
            "sender": {"name": "VeriSafe", "email": os.environ.get("BREVO_SENDER_EMAIL")},
            "to": [{"email": email}],
            "subject": subject,
            "htmlContent": message
        }
        response = requests.post(url, json=payload, headers=headers)
        print(f"Brevo response: {response.status_code} - {response.text}")  
# VIEWS
def home(request):
    threat_detected_object = Threats_Detected.objects.get(name='threat')
    context = {'threats_detected' : format_number(threat_detected_object.threat_detected)}
    return render(request, template_name="home.html", context=context)

@ratelimit(key='ip', rate='10/m', method='POST', block=True)
def loginUser(request):
    was_limited = getattr(request, 'limited', False)
    
    if was_limited:
        raise PermissionDenied("You have reached the maximum number of login attempts.")
    
    if request.user.is_authenticated:
        return redirect('/')
    
    if request.method == "POST":
        login_username = request.POST['email']
        login_password = request.POST['password']
        
        try:
            if "@" in login_username:
                user_obj = User.objects.get(email=login_username)
                auth_username = user_obj.username
            else:
                auth_username = login_username
        except User.DoesNotExist:
            auth_username = login_username

        user = authenticate(request, username=auth_username, password=login_password)

        if user is not None:
            login(request, user)
            messages.success(request, "You have successfully logged in to VeriSafe.")
            return redirect('/')
        
        user_exists = User.objects.filter(username=auth_username).exists() or User.objects.filter(email=login_username).exists()
        if user_exists:
            if User.objects.get(username=auth_username).is_active:
                messages.error(request, "Invalid credentials. Please check your password and try again.")
            else:
                messages.error(request, "Your account isn't verified. Please verify it to process furthur.")
                send_mail(user=User.objects.get(username=auth_username), email=User.objects.get(username=auth_username).email, type="verification")
                return render(request, 'registeration_success.html', {'email': User.objects.get(username=auth_username).email})
        else:
            messages.error(request, "No account exists for the given information.")
    
        return redirect('/login')
        
    return render(request, template_name="login.html")

@ratelimit(key='ip', rate='10/m', method='POST', block=True)
def register(request):
    if request.user.is_authenticated:
        return redirect('/')
    
    if request.method == "POST":
        firstName = request.POST['firstName']
        lastName = request.POST['lastName']
        email = request.POST['email'].lower()
        username = request.POST['username'].lower()
        password = request.POST['password']
        phone = request.POST['mobile']

        if User.objects.filter(username = username).first():
            messages.error(request, "This username is already taken")
            return redirect('/register')

        elif User.objects.filter(email = email).first():
            messages.error(request, "An account with this email already exists please try another.")
            return redirect('/register')
        
        else:
            user = User.objects.create_user(username, email, password)
            user.is_active = False
            user.first_name = firstName
            user.last_name = lastName

            userinfo = Userdetail(user=User.objects.filter(username=username).first(), username=username, phone=phone)
            userinfo.save()
            user.save()

            send_mail(user=user, email=user.email, type="verification")
            return render(request, 'registeration_success.html', {'email': user.email})
        
    return render(request, template_name="registeration.html")

def profileView(request):
    if not request.user.is_authenticated:
        return redirect('/')
    
    user = request.user
    userDetail = Userdetail.objects.filter(username=user.username).first()
    phone = userDetail.phone # type: ignore

    if request.method == "POST":
        firstName = request.POST['firstName']
        lastName = request.POST['lastName']
        phone = request.POST['mobile']
        email =  request.POST['email']

        if (firstName != user.first_name) or (lastName != user.last_name) or (phone != userDetail.phone) or (email != user.email): # type: ignore
            user.first_name = firstName
            user.last_name = lastName
            userDetail.phone = phone # type: ignore
            if email != user.email:
                send_mail(user=user, email=email, type="verification")
                user.is_active = False
                user.email = email
                user.save()
                userDetail.save() # type: ignore
                return render(request, 'registeration_success.html', {'email': email})
            
            user.save()
            userDetail.save() # type: ignore
        else:
            return redirect('/profile')
    
    if phone == None:
        context = {'phone': ''}
    else:
        context = {'phone': phone}
    return render(request, template_name="profile.html", context=context)

def logoutUser(request):
    if not request.user.is_authenticated:
        return redirect('/')
    
    logout(request)
    messages.success(request,"User logged out succesfully.")
    return redirect('/')

def activate(request, uidb64, token):
    try:
        uid = force_str(urlsafe_base64_decode(uidb64))
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None

    if user is not None and default_token_generator.check_token(user, token):
        user.is_active = True
        user.save()
        messages.success(request, "Account activated succesfully.")
        login(request, user) 
        return redirect('/')
    else:
        messages.error(request, "Activation link not working.")
        return redirect('/')
    
def about(request):
    return render(request, template_name="about.html")

def voice_analysis(request):
    threat_detected_object = Threats_Detected.objects.get(name='threat')
    if request.method == 'POST':
        audio_file = request.FILES.get('audio_file')

        try:
            files = {"file": (audio_file.name, audio_file.file, audio_file.content_type)}
            response = requests.post(VOICE_DETECTOR_API_LINK, files=files)
            response.raise_for_status()
            prediction = response.json()

            threat_detected_object.threat_detected += 1
            threat_detected_object.save()
        except:
            return None

        verdict = prediction['status']
        confidence_score = round(prediction['confidence'], 2)
        file_size = audio_file.size
        file_name = audio_file.name

        if request.user.is_authenticated:
            user = request.user
            Voice_Record.objects.create(user=user, file_name=file_name, file_size=file_size, verdict=verdict, confidence=confidence_score)
        spectrogram = prediction['spectrogram']
        heatmap = prediction['heatmap']

        return JsonResponse({
            'status'    : verdict,
            'confidence': confidence_score,
            'spectrogram' : spectrogram,
            'heatmap' : heatmap,
        })
    return render(request, 'voice_analysis.html')

def phishing_analysis(request):
    threat_detected_object = Threats_Detected.objects.get(name='threat')
    if request.method == "POST":
        url = request.POST.get('url', '').strip()
 
        if not url:
            return JsonResponse({'error': 'No URL provided.'}, status=400)
 
        try:
            start   = time.time()
            response = requests.post(URL_DETECTOR_API_LINK, json={"url": url})
            response.raise_for_status()
            results = response.json()
            duration = round(time.time() - start, 2)
            threat_detected_object.threat_detected += 1
            threat_detected_object.save()
        except:
            return None
        
        if request.user.is_authenticated:
            Urls_Record.objects.create(user=request.user, url=url, verdict=results['label'], confidence=float(results['confidence']), risk_score=float(results['risk_score']), top_signals=results['top_signals'])
 
        return JsonResponse({
            'status'     : results['label'],
            'confidence' : float(results['confidence']),
            'risk_score' : float(results['risk_score']),
            'top_signals': results['top_signals'],
            'duration'   : duration,
        })
 
    return render(request, template_name="phishing_check.html")

def checkRecords(request):
    if not request.user.is_authenticated:
        return redirect('/')

    PAGE_SIZE = 10

    date_str = request.GET.get('date', '').strip()
    date_filter_kwargs = {}
    if date_str:
        try:
            from datetime import datetime
            parsed_date = datetime.strptime(date_str, '%Y-%m-%d').date()
            date_filter_kwargs = {'date_time_verified__date': parsed_date}
        except ValueError:
            date_str = ''

    voice_qs = Voice_Record.objects.filter(user=request.user, **date_filter_kwargs).order_by('-date_time_verified')
    voice_paginator = Paginator(voice_qs, PAGE_SIZE)
    voice_page = voice_paginator.get_page(request.GET.get('voice_page', 1))

    urls_qs = Urls_Record.objects.filter(user=request.user, **date_filter_kwargs).order_by('-date_time_verified')
    urls_paginator = Paginator(urls_qs, PAGE_SIZE)
    urls_page = urls_paginator.get_page(request.GET.get('url_page', 1))

    for url_record in urls_page:
        try:
            url_record.parsed_signals = ast.literal_eval(url_record.top_signals)
        except (ValueError, SyntaxError):
            url_record.parsed_signals = []

    if request.headers.get('X-Tab') == 'voice':
        return render(request, 'voice_records.html', {'voice_records': voice_page})

    if request.headers.get('X-Tab') == 'link':
        return render(request, 'url_records.html', {'urls_records': urls_page})

    context = {
        'voice_records': voice_page,
        'urls_records':  urls_page,
    }
    return render(request, template_name='records.html', context=context)

def change_password(request):
    if request.method == "POST":
        current = request.POST.get('current_password')
        new     = request.POST.get('new_password')

        user = authenticate(username=request.user.username, password=current)
        if user is None:
            messages.error(request, "Current password is incorrect.")
        else:
            user.set_password(new)
            user.save()
            update_session_auth_hash(request, user)
            messages.success(request, "Password updated successfully.")
    
    return render(request, "change_password.html")

def forgot_password(request):
    if request.user.is_authenticated:
        return redirect('/')

    if request.method == "POST":
        email = request.POST.get('email', '').strip().lower()
        
        if not User.objects.filter(email=email).exists():
            messages.error(request, "No account exists with this email address.")
            return redirect('/forgot-password')

        user  = User.objects.get(email=email)
        send_mail(user=user, email=email, type="reset")
        return render(request, 'forgot_password_sent.html', {'email': email})

    return render(request, 'forgot_password.html')

def reset_password(request, uidb64, token):
    try:
        uid  = force_str(urlsafe_base64_decode(uidb64))
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None

    # Validate token
    if user is None or not default_token_generator.check_token(user, token):
        messages.error(request, "This password reset link is invalid or has expired.")
        return redirect('/forgot-password')

    if request.method == "POST":
        new_password  = request.POST.get('new_password', '')
        confirm_password = request.POST.get('confirm_password', '')

        if not new_password:
            messages.error(request, "Password cannot be empty.")
            return render(request, 'reset_password.html', {'uid': uidb64, 'token': token})

        if new_password != confirm_password:
            messages.error(request, "Passwords do not match.")
            return render(request, 'reset_password.html', {'uid': uidb64, 'token': token})

        user.set_password(new_password)
        user.save()
        messages.success(request, "Password reset successfully. You can now log in.")
        return redirect('/login')

    return render(request, 'reset_password.html', {'uid': uidb64, 'token': token})