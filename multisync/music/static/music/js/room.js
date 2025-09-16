(function () {
  const roomCode = window.MULTISYNC && window.MULTISYNC.roomCode;
  const isHost = window.MULTISYNC && window.MULTISYNC.isHost;
  if (!roomCode) return console.error("No room code");

  const wsProto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${wsProto}://${location.host}/ws/room/${roomCode}/`);

  const player = document.getElementById("audio-player");
  const songTitle = document.getElementById("song-title");
  const uploadBtn = document.getElementById("uploadBtn");
  const fileInput = document.getElementById("fileInput");
  const playBtn = document.getElementById("playBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const stopBtn = document.getElementById("stopBtn");
  const rewindBtn = document.getElementById("rewindBtn");
  const forwardBtn = document.getElementById("forwardBtn");
  const seekBar = document.getElementById("seekBar");
  const volumeBar = document.getElementById("volumeBar");

  let serverOffset = 0;
  let unlocked = false;

  function log(msg) { console.log("[msync]", msg); }
  function send(data) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); }

  // --- CLOCK SYNC ---
  async function estimateOffset() {
    const tries = 3;
    let sum = 0;
    for (let i = 0; i < tries; i++) {
      const t0 = Date.now() / 1000;
      const pingId = i + 1;
      send({ action: "ping", id: pingId });
      const serverTime = await new Promise((res) => {
        function handler(e) {
          const d = JSON.parse(e.data);
          if (d.action === "pong" && d.id === pingId) {
            ws.removeEventListener("message", handler);
            res(d.server_time);
          }
        }
        ws.addEventListener("message", handler);
      });
      const t3 = Date.now() / 1000;
      sum += serverTime - (t0 + (t3 - t0)/2);
    }
    serverOffset = sum / tries;
    log("Estimated offset: " + serverOffset.toFixed(3) + "s");
  }

  ws.addEventListener("open", async () => {
    log("WebSocket open");
    await estimateOffset();
  });

  ws.addEventListener("message", (ev) => {
    const data = JSON.parse(ev.data);

    if (!isHost) {
      // Joinee mirrors host
      switch (data.action) {
        case "load":
          player.src = data.song_url;
          player.load();
          songTitle.innerText = data.title;
          break;
        case "start":
        case "play":
          player.currentTime = data.position || 0;
          player.play().catch(() => {});
          break;
        case "pause":
          player.pause();
          break;
        case "seek":
          player.currentTime = data.timestamp || 0;
          break;
      }
    }
  });

  // --- HOST CONTROLS ---
  if (isHost) {

    // Upload song
    uploadBtn?.addEventListener("click", async () => {
      if (!fileInput.files.length) return alert("Choose a file first");
      const formData = new FormData();
      formData.append("file", fileInput.files[0]);
      const response = await fetch(`/upload/${roomCode}/`, {
        method: "POST",
        body: formData,
        headers: { "X-CSRFToken": getCookie("csrftoken") },
      });
      const data = await response.json();
      if (data.url) {
        player.src = data.url;
        player.load();
        songTitle.innerText = data.name;
        send({ action: "load", song_url: data.url, title: data.name });
      } else alert("Upload failed");
    });

    // Play / Pause / Stop
    playBtn?.addEventListener("click", () => {
      player.play();
      send({ action: "play", position: player.currentTime });
    });

    pauseBtn?.addEventListener("click", () => {
      player.pause();
      send({ action: "pause", timestamp: player.currentTime });
    });

    stopBtn?.addEventListener("click", () => {
      player.pause();
      player.currentTime = 0;
      send({ action: "pause", timestamp: 0 });
    });

    // Rewind / Forward
    rewindBtn?.addEventListener("click", () => {
      player.currentTime = Math.max(0, player.currentTime - 10);
      send({ action: "seek", timestamp: player.currentTime });
    });
    forwardBtn?.addEventListener("click", () => {
      player.currentTime = Math.min(player.duration || 0, player.currentTime + 10);
      send({ action: "seek", timestamp: player.currentTime });
    });

    // Seek bar
    seekBar?.addEventListener("input", () => {
      player.currentTime = parseFloat(seekBar.value);
      send({ action: "seek", timestamp: player.currentTime });
    });

    player.addEventListener("timeupdate", () => {
      if (seekBar) seekBar.value = player.currentTime;
    });

    // Volume
    volumeBar?.addEventListener("input", () => {
      player.volume = parseFloat(volumeBar.value);
    });

  } else {
    // Joinee: remove host controls
    document.getElementById("host-controls")?.remove();
  }

  // --- AUTOPLAY UNLOCK ---
  document.addEventListener("click", () => {
    if (!unlocked) {
      player.play().then(() => { player.pause(); unlocked = true; log("Audio unlocked"); }).catch(() => {});
    }
  });

  function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== "") {
      const cookies = document.cookie.split(";").map(c => c.trim());
      for (let cookie of cookies) {
        if (cookie.startsWith(name + "=")) {
          cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
          break;
        }
      }
    }
    return cookieValue;
  }

})();
