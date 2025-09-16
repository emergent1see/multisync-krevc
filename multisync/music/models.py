from django.db import models

class Room(models.Model):
    code = models.CharField(max_length=8, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    host_name = models.CharField(max_length=100, blank=True)
    current_song_url = models.CharField(max_length=400, blank=True)
    is_playing = models.BooleanField(default=False)
    position = models.FloatField(default=0.0)  # seconds

    def __str__(self):
        return self.code

class Song(models.Model):
    room = models.ForeignKey(Room, on_delete=models.CASCADE, related_name='songs')
    file = models.FileField(upload_to='songs/')
    title = models.CharField(max_length=255, blank=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title or self.file.name
