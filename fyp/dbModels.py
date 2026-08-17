from django.contrib.auth.models import User
from django.db import models

class Userdetail(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, primary_key=True)
    username = models.CharField(max_length=60, default="")
    phone = models.CharField(max_length=40, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.username+"'s "+" detail"
    
class Threats_Detected(models.Model):
    name = models.CharField(max_length=20, default='threat')
    threat_detected = models.BigIntegerField(default=0)

    def __str__(self):
        return f"{self.threat_detected} threat(s) detected"
    
class Voice_Record(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    file_name = models.CharField(max_length=2000, default='')
    file_size = models.IntegerField(default=0)
    verdict = models.CharField(max_length=100, default='')
    confidence = models.FloatField(default=0.0)
    date_time_verified = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.user.username}'s voice check record"
    
class Urls_Record(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    url = models.CharField(max_length=9999, default='')
    verdict = models.CharField(max_length=100, default='')
    confidence = models.FloatField(default=0.0)
    risk_score = models.FloatField(default=0.0)
    top_signals = models.CharField(default='', max_length=9999)
    date_time_verified = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"{self.user.username}'s url check record"