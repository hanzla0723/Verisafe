from django.contrib import admin
from .dbModels import *
# Register your models here.

admin.site.register(Userdetail)
admin.site.register(Threats_Detected)
admin.site.register(Voice_Record)
admin.site.register(Urls_Record)