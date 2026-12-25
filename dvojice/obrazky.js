"use strict";
/* Fotky na pozadí televize: první patří okruhu, dalších deset jeho otázkám. Kde by záběr napovídal, je null a zůstane fotka okruhu.
   Když se obrázek nenačte, kvíz běží dál na modrém pozadí. */
const FOTKY = (() => {
  // Volné fotky z Wikimedia Commons (autoři ve fotky.html).
  const PHOTOS = [
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/ca/Bankett1.JPG/1920px-Bankett1.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/BOULANGERIE_P%C3%82TISSERIE_AU_BON_PAIN_DU_PRE.jpg/1920px-BOULANGERIE_P%C3%82TISSERIE_AU_BON_PAIN_DU_PRE.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7d/Kitchen_at_CIA_Copia.jpg/1920px-Kitchen_at_CIA_Copia.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Armon_Yekaterina_IMG_7360.JPG/1920px-Armon_Yekaterina_IMG_7360.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Vinmark.JPG/1920px-Vinmark.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/N%C3%A1%C5%99ad%C3%AD_a_n%C3%A1dob%C3%AD_pro_velkokapacitn%C3%AD_kuchyn%C4%9B.jpg/1920px-N%C3%A1%C5%99ad%C3%AD_a_n%C3%A1dob%C3%AD_pro_velkokapacitn%C3%AD_kuchyn%C4%9B.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Baursaki.jpg/1920px-Baursaki.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/82/Chianti_road_in_Tuscany.jpg/1920px-Chianti_road_in_Tuscany.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/ElFarolito24thBART.JPG/1920px-ElFarolito24thBART.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/IMG_0144_Veduta_di_Castelnuovo.JPG/1920px-IMG_0144_Veduta_di_Castelnuovo.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/Ball_Hofa_Pegnitz_2009_%2817%29.JPG/1920px-Ball_Hofa_Pegnitz_2009_%2817%29.JPG",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/75/06_Activities%2CFood%2CMarket_MAYA_D1_408.jpg/1920px-06_Activities%2CFood%2CMarket_MAYA_D1_408.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cd/20160831_NRT_6942_%2829392239963%29.jpg/1920px-20160831_NRT_6942_%2829392239963%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/-_panoramio_%284369%29.jpg/1920px--_panoramio_%284369%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d7/Marina_manitou2121.jpg/1920px-Marina_manitou2121.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/6_31PM.jpg/1920px-6_31PM.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/2011-06-25_16-03-30_Mauritius_Port_Louis_Port_Louis.jpg/1920px-2011-06-25_16-03-30_Mauritius_Port_Louis_Port_Louis.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/20160831_NRT_6937_%2829392240363%29.jpg/1920px-20160831_NRT_6937_%2829392240363%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/582297492924729fk.jpg/1920px-582297492924729fk.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Serpenteando_-_panoramio.jpg/1920px-Serpenteando_-_panoramio.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bd/Limassol%2C_Cyprus_at_night.jpg/1920px-Limassol%2C_Cyprus_at_night.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/ETH-BIB_Dia_338-149_FO_CFhe_44_Nussbaum-Viadukt_xx061942.jpg/1920px-ETH-BIB_Dia_338-149_FO_CFhe_44_Nussbaum-Viadukt_xx061942.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Alanis_Morissette_-_%27Livet_at_sunset%27_2012-07-16_22-14-03.jpg/1920px-Alanis_Morissette_-_%27Livet_at_sunset%27_2012-07-16_22-14-03.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Ak1_Music_Studio.jpg/1920px-Ak1_Music_Studio.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c6/Console_photo_at_Off_the_wall_studio.jpg/1920px-Console_photo_at_Off_the_wall_studio.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/2012-366-260_Can_You_Dig_It%3F_%287995115971%29.jpg/1920px-2012-366-260_Can_You_Dig_It%3F_%287995115971%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Agora_.jpg/1920px-Agora_.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/110416-F-AY498-020_%285626721081%29.jpg/1920px-110416-F-AY498-020_%285626721081%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/9C3A1298.jpg/1920px-9C3A1298.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/20070727-beleuvenissen-gocoo-11.jpg/1920px-20070727-beleuvenissen-gocoo-11.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/4_kinds_of_phonograms_with_players.JPG/1920px-4_kinds_of_phonograms_with_players.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d6/2015-365-237_The_Unbreakable_Microgroove_%2820897700991%29.jpg/1920px-2015-365-237_The_Unbreakable_Microgroove_%2820897700991%29.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Paper_Over_The_Cracks.jpg/1920px-Paper_Over_The_Cracks.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Bibioteke_lives_e_walon.jpg/1920px-Bibioteke_lives_e_walon.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Bookshop%2C_Cent_Quatre%2C_Paris_21_November_2010_002.jpg/1920px-Bookshop%2C_Cent_Quatre%2C_Paris_21_November_2010_002.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Foggy_Forest_%28256920249%29.jpeg/1920px-Foggy_Forest_%28256920249%29.jpeg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Biblioteca_dj.JPG/1920px-Biblioteca_dj.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Bookshop%2C_Rue_des_Ecoles_and_Rue_de_Poissy%2C_Paris.jpg/1920px-Bookshop%2C_Rue_des_Ecoles_and_Rue_de_Poissy%2C_Paris.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Acheshbok%2C_%D0%AE%D0%B6%D0%BD%D1%8B%D0%B5_%D0%BE%D1%82%D1%80%D0%BE%D0%B3%D0%B8_%D0%B3%D0%BE%D1%80%D1%8B_%D0%90%D1%87%D0%B5%D1%88%D0%B1%D0%BE%D0%BA_%D0%BD%D0%B0_%D0%B7%D0%B0%D0%BA%D0%B0%D1%82%D0%B5%2C_%D0%B4%D1%80%D0%B0%D0%BC%D0%B0%D1%82%D0%B8%D1%87%D0%BD%D1%8B%D0%B5_%D0%BF%D0%BE%D0%B3%D0%BE%D0%B4%D0%BD%D1%8B%D0%B5_%D1%83%D1%81%D0%BB%D0%BE%D0%B2%D0%B8%D1%8F%2C_%D0%B3%D0%BE%D1%80%D1%8B_%D0%97%D0%B0%D0%BF%D0%B0%D0%B4%D0%BD%D0%BE%D0%B3%D0%BE_%D0%9A%D0%B0%D0%B2%D0%BA%D0%B0%D0%B7%D0%B0.jpg/1920px-Acheshbok%2C_%D0%AE%D0%B6%D0%BD%D1%8B%D0%B5_%D0%BE%D1%82%D1%80%D0%BE%D0%B3%D0%B8_%D0%B3%D0%BE%D1%80%D1%8B_%D0%90%D1%87%D0%B5%D1%88%D0%B1%D0%BE%D0%BA_%D0%BD%D0%B0_%D0%B7%D0%B0%D0%BA%D0%B0%D1%82%D0%B5%2C_%D0%B4%D1%80%D0%B0%D0%BC%D0%B0%D1%82%D0%B8%D1%87%D0%BD%D1%8B%D0%B5_%D0%BF%D0%BE%D0%B3%D0%BE%D0%B4%D0%BD%D1%8B%D0%B5_%D1%83%D1%81%D0%BB%D0%BE%D0%B2%D0%B8%D1%8F%2C_%D0%B3%D0%BE%D1%80%D1%8B_%D0%97%D0%B0%D0%BF%D0%B0%D0%B4%D0%BD%D0%BE%D0%B3%D0%BE_%D0%9A%D0%B0%D0%B2%D0%BA%D0%B0%D0%B7%D0%B0.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/2012-Buecherstand_Plaza_de_Armas_anagoria_02.JPG/1920px-2012-Buecherstand_Plaza_de_Armas_anagoria_02.JPG",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Liber_pontificalis_-_Albert_de_Sternberg.jpg/1920px-Liber_pontificalis_-_Albert_de_Sternberg.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/%D0%9C%D0%B8%D1%81%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B8%D0%B9_%D0%BA%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD_%D1%80%D0%B5%D0%BA%D0%B8_%D0%A5%D0%BE%D0%B4%D0%B7%D1%8C_%D0%B2_%D1%82%D1%83%D0%BC%D0%B0%D0%BD%D0%B5%2C_%D0%97%D0%B0%D0%BF%D0%B0%D0%B4%D0%BD%D1%8B%D0%B9_%D0%9A%D0%B0%D0%B2%D0%BA%D0%B0%D0%B7.jpg/1920px-%D0%9C%D0%B8%D1%81%D1%82%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%B8%D0%B9_%D0%BA%D0%B0%D0%BD%D1%8C%D0%BE%D0%BD_%D1%80%D0%B5%D0%BA%D0%B8_%D0%A5%D0%BE%D0%B4%D0%B7%D1%8C_%D0%B2_%D1%82%D1%83%D0%BC%D0%B0%D0%BD%D0%B5%2C_%D0%97%D0%B0%D0%BF%D0%B0%D0%B4%D0%BD%D1%8B%D0%B9_%D0%9A%D0%B0%D0%B2%D0%BA%D0%B0%D0%B7.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Bookshop%2C_Cent_Quatre%2C_Paris_21_November_2010_001.jpg/1920px-Bookshop%2C_Cent_Quatre%2C_Paris_21_November_2010_001.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Bedrich_de_Donin_-_Book.jpg/1920px-Bedrich_de_Donin_-_Book.jpg",
    ],
    [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/A_deep_infrared_view_of_the_Orion_Nebula_from_HAWK-I_-_Eso1625a.jpg/1920px-A_deep_infrared_view_of_the_Orion_Nebula_from_HAWK-I_-_Eso1625a.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Emission_nebulae_in_Cassiopeia.jpg/1920px-Emission_nebulae_in_Cassiopeia.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Monterosso_star-biss-k.jpg/1920px-Monterosso_star-biss-k.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/Butterfly_Nebula_in_the_Sadr_Region.jpg/1920px-Butterfly_Nebula_in_the_Sadr_Region.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Backyard_photo_of_the_Orion_Nebula.jpg/1920px-Backyard_photo_of_the_Orion_Nebula.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/2011-07-29-deep-sky-8.jpg/1920px-2011-07-29-deep-sky-8.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8b/19960605_23l.jpg/1920px-19960605_23l.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/Baby-Nebel.jpg/1920px-Baby-Nebel.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/HartRAO_small_radio_telescope.jpg/1920px-HartRAO_small_radio_telescope.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/Cygnus_region_in_emission_lines.jpg/1920px-Cygnus_region_in_emission_lines.jpg",
      "https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Aquinoktium_-_Orion_nebula.jpg/1920px-Aquinoktium_-_Orion_nebula.jpg",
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
