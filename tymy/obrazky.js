"use strict";
/* Fotky na pozadí televize: první patří okruhu, dalších deset jeho otázkám. Kde by záběr napovídal, je null a zůstane fotka okruhu.
   Když se obrázek nenačte, kvíz běží dál na modrém pozadí. */
const FOTKY = (() => {
  // Volné fotky z Wikimedia Commons (autoři ve fotky.html), filmové záběry z JustWatch.
  const PHOTOS = [
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/79/Night_view_of_the_Castle_and_Charles_Bridge%2C_Prague_-_8019.jpg/1920px-Night_view_of_the_Castle_and_Charles_Bridge%2C_Prague_-_8019.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Bohemian_Switzerland_%2852446472934%29.jpg/1920px-Bohemian_Switzerland_%2852446472934%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/Lonely_Tree_%28112038295%29.jpeg/1920px-Lonely_Tree_%28112038295%29.jpeg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/Cesky_Krumlov_01.jpg/1920px-Cesky_Krumlov_01.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Colorful_idyllic_sunset_landscape_at_lake_Lipno.jpg/1920px-Colorful_idyllic_sunset_landscape_at_lake_Lipno.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/%C4%8Cesk%C3%BD_r%C3%A1j_-_Trosky.jpg/1920px-%C4%8Cesk%C3%BD_r%C3%A1j_-_Trosky.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Summertime._Moravian_Field.jpg/1920px-Summertime._Moravian_Field.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/The_Castle_and_Charles_Bridge%2C_Prague_-_7982.jpg/1920px-The_Castle_and_Charles_Bridge%2C_Prague_-_7982.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Cesky_Krumlov_027.JPG/1920px-Cesky_Krumlov_027.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/Windmill_in_Moravia.jpg/1920px-Windmill_in_Moravia.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/Bohemian_Switzerland_%2852445787324%29.jpg/1920px-Bohemian_Switzerland_%2852445787324%29.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Berliner_Olympiastadion_night.jpg/1920px-Berliner_Olympiastadion_night.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Falmer_Stadium_-_night.jpg/1920px-Falmer_Stadium_-_night.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Golf_course_in_Clackmannanshire%2C_Scotland_-_2022.jpg/1920px-Golf_course_in_Clackmannanshire%2C_Scotland_-_2022.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/ANIVERSARIO_DEL_COLEGIO_MILITAR_FRANCISCO_BOLOGNESI_%2814175210827%29.jpg/1920px-ANIVERSARIO_DEL_COLEGIO_MILITAR_FRANCISCO_BOLOGNESI_%2814175210827%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/Babusar_Top%2C_KPK%2C_Pakistan_-5.jpg/1920px-Babusar_Top%2C_KPK%2C_Pakistan_-5.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/Hazza_Bin_Zayed_Stadium_night.jpg/1920px-Hazza_Bin_Zayed_Stadium_night.jpg",
      null,
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/Olympic_Stadium_Munich_-_Rows_of_Seats%2C_April_2019_-04.jpg/1920px-Olympic_Stadium_Munich_-_Rows_of_Seats%2C_April_2019_-04.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Iloilo_Sports_Center_track_01.JPG/1920px-Iloilo_Sports_Center_track_01.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Petrovskiy_football_stadium_in_SPB.jpg/1920px-Petrovskiy_football_stadium_in_SPB.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/Charles_Abela_Memorial_Stadium_Night.jpg/1920px-Charles_Abela_Memorial_Stadium_Night.jpg",
    ],
    [
      "https://images.justwatch.com/backdrop/275196554/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/301567774/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/65234088/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/176200275/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/150308478/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/117143979/s1920/foto.jpg",
      "https://images.justwatch.com/backdrop/327523233/s1920/foto.jpg",
      null,
      "https://images.justwatch.com/backdrop/327086620/s1920/foto.jpg",
      null,
      "https://images.justwatch.com/backdrop/8715758/s1920/foto.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/Flora_of_Tanzania_0618_Nevit.jpg/1920px-Flora_of_Tanzania_0618_Nevit.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/53/Arauc%C3%A1rias_ao_fundo_Parque_Nacional_da_Serra_da_Bocaina_-_denoise.jpg/1920px-Arauc%C3%A1rias_ao_fundo_Parque_Nacional_da_Serra_da_Bocaina_-_denoise.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/2014_Track_on_Fremington_Edge.jpg/1920px-2014_Track_on_Fremington_Edge.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/2909_vallon_moy_res.jpg/1920px-2909_vallon_moy_res.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Flora_of_Tanzania_0592_Nevit.jpg/1920px-Flora_of_Tanzania_0592_Nevit.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Amanhecer_no_Hercules_--.jpg/1920px-Amanhecer_no_Hercules_--.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Tymfristos_summit.jpg/1920px-Tymfristos_summit.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/500px_photo_%2833579349%29.jpeg/1920px-500px_photo_%2833579349%29.jpeg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Tymfristos_flower-rich_grassland.jpg/1920px-Tymfristos_flower-rich_grassland.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/2013_Rainbow_over_Washfold.jpg/1920px-2013_Rainbow_over_Washfold.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/1_julian_alps_panorama.jpg/1920px-1_julian_alps_panorama.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/970525-Damavand-IMG_6569-2.jpg/1920px-970525-Damavand-IMG_6569-2.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c6/Barranco_Valle_de_la_Fuente_-_Fuerteventura.jpg/1920px-Barranco_Valle_de_la_Fuente_-_Fuerteventura.jpg",
      null,
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/94/Aerial_-_Coutts%2C_Alberta_%26_Sweet_Grass%2C_MT_01_-_white_balanced_%2810321201586%29.jpg/1920px-Aerial_-_Coutts%2C_Alberta_%26_Sweet_Grass%2C_MT_01_-_white_balanced_%2810321201586%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/Val_Gardena_-_Gr%C3%B6den_winter.jpg/1920px-Val_Gardena_-_Gr%C3%B6den_winter.jpg",
      null,
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/A_Fantasy_Land_%2853809924%29.jpeg/1920px-A_Fantasy_Land_%2853809924%29.jpeg",
      null,
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/GunsNRoses160617-61_%2835271773841%29.jpg/1920px-GunsNRoses160617-61_%2835271773841%29.jpg",
      null,
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Stone_golf_bridge.jpg/1920px-Stone_golf_bridge.jpg",
    ],
  ];
  const box = document.createElement("div");
  box.className = "photo";
  box.setAttribute("aria-hidden", "true");
  document.body.prepend(box);
  let current = null, warm = null; // warm drží další fotku v paměti, aby naskočila hned

  const pick = (topic, place) => { const row = PHOTOS[topic - 1]; return row ? row[place] || row[0] || null : null; };
  const load = (url) => {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.src = url;
    return img;
  };
  const clear = () => { box.textContent = ""; document.body.classList.remove("with-photo"); };

  return {
    PHOTOS,
    /** place 0 je fotka okruhu, 1 až 10 fotka otázky. Bez okruhu se fotka schová. */
    show(topic, place, dim) {
      document.body.classList.toggle("dim", Boolean(dim));
      const id = topic ? pick(topic, place) : null;
      if (id === current) return;
      current = id;
      if (!id) { clear(); return; }
      const img = load(id);
      img.onload = () => {
        if (current !== id) return;
        const old = [...box.children];
        box.append(img);
        document.body.classList.add("with-photo");
        setTimeout(() => old.forEach((n) => n.remove()), 900);
      };
      img.onerror = () => { if (current === id) clear(); };
    },
    waiting: () => Boolean(current) && !(box.children.length === 1 && box.firstChild.src === current),
    warm(topic, place) { const id = pick(topic, place); if (id && id !== current) warm = load(id); },
  };
})();
