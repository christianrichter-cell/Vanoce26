"use strict";
/* Hudba na televizi: oficiální přehrávač YouTube v rohu, pro každý okruh dvě skladby pořád dokola.
   Nic se nestahuje. První spuštění musí být klepnutím, jinak prohlížeč zvuk nepustí. */
const HUDBA = (() => {
  // Pro každý okruh dvě skladby, první do páté otázky, druhá od šesté. Vedle každé je náhradní nahrávka.
  const SONGS = [
    [["G3lSONLLx70", "p_hdmt4vpBo"], ["U_JFLb1IItM", "4hswHOEQfj8"]],
    [["XfR9iY5y94s", "u3w_zuWYtig"], ["dBN86y30Ufc", "DGG7zAdQAsQ"]],
    [["-DHuW1h1wHw", "vmDDOFXSgAs"], ["dVh3ZzVDZik", "yqIQ1i8WkyE"]],
    [["OqvHWUZZdP0", "PdNilhpO0jY"], ["gFjveJ5sgeQ", "Xbsla8G_kV4"]],
    [["54hoKbTWon4", "lTYI9nsj1iw"], ["kpz8lpoLvrA", "Yo98PdmGzvo"]],
  ].reduce((all, pair) => all.concat(pair), []);
  const ENDS = {}; // dál už se nehraje, začne se znovu od začátku
  let player = null, ready = false, on = false, song = 0, spare = 0, errors = 0, since = 0;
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
    const id = SONGS[song][spare];
    if (on && ready) player.loadVideoById(ENDS[id] ? { videoId: id, endSeconds: ENDS[id] } : id);
  }
  function create() {
    const place = document.createElement("div");
    box.append(place);
    player = new YT.Player(place, {
      width: "100%", height: "100%", host: "https://www.youtube-nocookie.com", videoId: SONGS[song][0],
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0 },
      events: {
        onReady: () => { ready = true; player.setVolume(40); if (on) play(); },
        onStateChange: (e) => { if (e.data !== 0 || !on) return; if (ENDS[SONGS[song][spare]]) play(); else { player.seekTo(0); player.playVideo(); } },
        // Když skladbu nejde přehrát, střídá se s náhradní nahrávkou. Po šesti chybách rychle za sebou je do další skladby ticho.
        onError: () => { if (Date.now() - since > 15000) errors = 0; since = Date.now(); if (++errors <= 6) { spare = 1 - spare; setTimeout(play, errors > 1 ? 3000 : 0); } },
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
    topic(number, inTopic) {
      const next = ((number - 1) * 2 + (inTopic > 5 ? 1 : 0)) % SONGS.length;
      if (next === song) return;
      song = next; spare = 0; errors = 0;
      play();
    },
    number: () => song,
    playing: () => (ready ? { state: player.getPlayerState(), time: player.getCurrentTime(), id: (player.getVideoData() || {}).video_id } : null),
    speed: (rate) => player.setPlaybackRate(rate),
  };
})();
