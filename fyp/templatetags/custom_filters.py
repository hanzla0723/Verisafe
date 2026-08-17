from django import template

register = template.Library()

@register.filter
def to_mb(value):
    return round(value / (1024 * 1024), 2)