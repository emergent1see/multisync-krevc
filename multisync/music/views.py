import uuid, io, base64
from django.shortcuts import render, redirect, get_object_or_404
from django.http import JsonResponse
from django.conf import settings
from django.views.decorators.csrf import csrf_exempt
from .models import Room
import qrcode, os

def index(request):
    return render(request, "music/index.html")

def create_room(request):
    code = uuid.uuid4().hex[:6].upper()
    room = Room.objects.create(code=code)
    # mark as host
    request.session['is_host'] = True
    return redirect("music:room", room_code=room.code)

def room(request, room_code):
    room = get_object_or_404(Room, code=room_code)
    join_url = request.build_absolute_uri(f"/joinee/{room.code}/")
    img = io.BytesIO()
    qr = qrcode.make(join_url)
    qr.save(img, format="PNG")
    qr_b64 = base64.b64encode(img.getvalue()).decode()
    return render(request, "music/room.html", {
        "room": room,
        "room_code": room.code,
        "qr_b64": qr_b64,
    })

def joinee_room(request, room_code):
    room = get_object_or_404(Room, code=room_code)
    return render(request, "music/joinee_room.html", {
        "room": room,
        "room_code": room.code,
    })

@csrf_exempt
def upload_song(request, room_code):
    file = request.FILES['file']
    file_path = os.path.join(settings.MEDIA_ROOT, file.name)
    with open(file_path, 'wb+') as f:
        for chunk in file.chunks():
            f.write(chunk)
    file_url = request.build_absolute_uri(f"{settings.MEDIA_URL}{file.name}")
    return JsonResponse({"url": file_url, "name": file.name})

def join_room(request):
    if request.method == "POST":
        room_code = request.POST.get("room_code")
        if room_code:
            return redirect("music:joinee_room", room_code=room_code)
    return redirect("music:index")
