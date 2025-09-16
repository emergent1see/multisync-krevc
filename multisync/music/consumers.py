from channels.generic.websocket import AsyncWebsocketConsumer
import json
import time
from urllib.parse import parse_qs

# In-memory storage for current song per room
current_song_by_room = {}

class RoomConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_code = self.scope['url_route']['kwargs']['room_code']
        self.room_group_name = f'room_{self.room_code}'

        # Detect host via query parameter
        query = parse_qs(self.scope["query_string"].decode())
        self.is_host = query.get("host", ["false"])[0] == "true"

        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()

        if not self.is_host:
            # Send current song state to late joinees
            current_song = current_song_by_room.get(self.room_code)
            if current_song:
                await self.send(text_data=json.dumps({
                    "action": "load",
                    "song_url": current_song["url"],
                    "title": current_song["title"],
                }))
                if current_song.get("is_playing"):
                    await self.send(text_data=json.dumps({
                        "action": "play",
                        "position": current_song.get("position", 0)
                    }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        data = json.loads(text_data)
        action = data.get("action")

        if not self.is_host:
            return

        # Update song state
        if action == "load":
            current_song_by_room[self.room_code] = {
                "url": data["song_url"],
                "title": data.get("title", ""),
                "position": 0,
                "is_playing": False,
            }

        if action in ["play", "pause", "seek"]:
            song = current_song_by_room.get(self.room_code)
            if song:
                if action == "play":
                    song["is_playing"] = True
                    song["position"] = data.get("position", song.get("position", 0))
                elif action == "pause":
                    song["is_playing"] = False
                    song["position"] = data.get("timestamp", song.get("position", 0))
                elif action == "seek":
                    song["position"] = data.get("timestamp", song.get("position", 0))

        # Broadcast to all clients
        await self.channel_layer.group_send(
            self.room_group_name,
            {
                "type": "room_message",
                "message": data
            }
        )

    async def room_message(self, event):
        await self.send(text_data=json.dumps(event["message"]))
