"use strict";
/* Hudba na televizi: oficiální přehrávač YouTube v rohu, pro každý okruh jedna filmová skladba pořád dokola.
   Nic se nestahuje. První spuštění musí být klepnutím, jinak prohlížeč zvuk nepustí. */
const HUDBA = (() => {
  const SONGS = [
    ["Qd-Nst9zKJ8", "-DreB7a-TpI"], // Tři oříšky pro Popelku, úvodní motiv, Karel Svoboda
    ["rQ0r-R0M0ZA", "QFvCshTdq1Y"], // Sám doma, Somewhere in My Memory, John Williams
    ["tbBAZ50bWJg", "KzDeJQVRxeo"], // Shrek, Fairytale, Harry Gregson-Williams
    ["p_1kbjw9XXA", "oHwgPlCn8cs"], // Polární expres, suita, Alan Silvestri
    ["3yS6Gqn7XYQ", "MMvfOUer3Vo"], // Christmas at Hogwarts, Harry Potter a Kámen mudrců
  ];
  let player = null, ready = false, on = false, song = 0, spare = 0, errors = 0;
  const box = document.createElement("div"), button = document.createElement("button");
  box.className = "music-box";
  button.className = "music-button";
  button.type = "button";
  document.body.append(box, button);

  function show() {
    button.textContent = on ? "Vypnout hudbu" : "Zapnout hudbu";
    document.body.classList.toggle("music", on);
    window.dispatchEvent(new Event("resize"));
  }
  function play() {
    if (on && ready) player.loadVideoById(SONGS[song][spare]);
  }
  function create() {
    const place = document.createElement("div");
    box.append(place);
    player = new YT.Player(place, {
      width: "100%", height: "100%", host: "https://www.youtube-nocookie.com", videoId: SONGS[song][0],
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: () => { ready = true; player.setVolume(40); if (on) play(); },
        onStateChange: (e) => { if (e.data === 0 && on) { player.seekTo(0); player.playVideo(); } },
        // Když skladbu nejde přehrát, střídá se s náhradní nahrávkou. Po pár pokusech je do dalšího okruhu ticho.
        onError: () => { if (++errors <= 6) { spare = 1 - spare; setTimeout(play, errors > 1 ? 3000 : 0); } },
      },
    });
  }
  button.onclick = () => {
    on = !on;
    show();
    if (!on) { if (ready) player.stopVideo(); return; }
    errors = 0;
    if (player) { play(); return; }
    if (window.YT && YT.Player) { create(); return; }
    if (window.onYouTubeIframeAPIReady) return;
    window.onYouTubeIframeAPIReady = create;
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => { window.onYouTubeIframeAPIReady = null; on = false; show(); };
    document.head.append(script);
  };
  show();
  return {
    topic(number) {
      const next = (number - 1) % SONGS.length;
      if (next === song) return;
      song = next; spare = 0; errors = 0;
      play();
    },
    playing: () => (ready ? { state: player.getPlayerState(), time: player.getCurrentTime(), id: (player.getVideoData() || {}).video_id } : null),
    speed: (rate) => player.setPlaybackRate(rate),
  };
})();
