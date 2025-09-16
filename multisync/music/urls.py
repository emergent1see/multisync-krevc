from django.urls import path
from . import views

app_name = 'music'

urlpatterns = [
    path("", views.index, name="index"),
    path("create/", views.create_room, name="create_room"),
    path("room/<str:room_code>/", views.room, name="room"),
    path("joinee/<str:room_code>/", views.joinee_room, name="joinee_room"),
    path("upload/<str:room_code>/", views.upload_song, name="upload_song"),
    path("join/", views.join_room, name="join"),
]
