from django.urls import path as url_path
from fyp.views import *

urlpatterns = [
    url_path('',home,name="home"),
    url_path('about', about, name="about"),
    url_path('login', loginUser, name="login"),
    url_path('register', register, name="register"),
    url_path('profile', profileView, name="profileView"),
    url_path('profile/check-records', checkRecords, name="recordCheck"), # type: ignore
    url_path('logout', logoutUser, name="logout"),
    url_path('activate/<uidb64>/<token>/', activate, name='activate'),
    url_path('voice_analysis', voice_analysis, name="voiceAnalysis"),
    url_path('phishing_check', phishing_analysis, name="phishingAnalysis"),
    url_path('profile/change-password', change_password, name="changePassword"),
    url_path('forgot-password/', forgot_password, name='forgotPassword'),
    url_path('reset-password/<uidb64>/<token>/', reset_password, name='resetPassword'),
]
