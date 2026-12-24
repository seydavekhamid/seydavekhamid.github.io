/* Şeyda & Khamid nişan davetiyesi
   Katılımlar, çalma listesi ve misafir fotoğrafları Supabase'de tutulur.
   Sunucuya ulaşılamazsa sayfa yerel moda düşer ve yine de çalışır. */
(function () {
  "use strict";

  var SUNUCU = "https://kktccoemqkbqmzwglied.supabase.co";
  var ANAHTAR = "sb_publishable_Sz-nAxLp4oqql_QV1Q0T4w_1TOWJ5Pl";
  var KOVA = "misafir-fotograflari";
  var YENILEME_MS = 10000;
  var NISAN = "2027-01-23T19:00:00+03:00";

  var api = SUNUCU + "/rest/v1/";
  var depoYukle = SUNUCU + "/storage/v1/object/" + KOVA + "/";
  var depoGoster = SUNUCU + "/storage/v1/object/public/" + KOVA + "/";
  var cevrimici = false;

  function basliklar(ek) {
    var h = { apikey: ANAHTAR, Authorization: "Bearer " + ANAHTAR };
    if (ek) for (var k in ek) h[k] = ek[k];
    return h;
  }

  function listele(tablo, sira) {
    return fetch(api + tablo + "?select=*&order=" + sira, { headers: basliklar() })
      .then(function (y) {
        if (!y.ok) throw new Error(tablo + " okunamadı: " + y.status);
        return y.json();
      });
  }

  function ekle(tablo, kayit) {
    return fetch(api + tablo, {
      method: "POST",
      headers: basliklar({ "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify(kayit)
    }).then(function (y) {
      if (y.status === 409) throw new Error("tekrar");
      if (!y.ok) throw new Error(tablo + " yazılamadı: " + y.status);
      return true;
    });
  }

  /* ---------- yerel yedek ---------- */
  function yerelOku(anahtar) {
    try { return JSON.parse(localStorage.getItem(anahtar) || "[]"); }
    catch (e) { return []; }
  }
  function yerelYaz(anahtar, deger) {
    try { localStorage.setItem(anahtar, JSON.stringify(deger)); } catch (e) {}
  }

  /* ---------- geri sayım ---------- */
  var hedef = new Date(NISAN).getTime();
  var sGun = document.getElementById("s-gun");
  var sSaat = document.getElementById("s-saat");
  var sDakika = document.getElementById("s-dakika");
  var sSaniye = document.getElementById("s-saniye");

  function ikiHane(n) { return n < 10 ? "0" + n : String(n); }

  function sayaciCiz() {
    var fark = hedef - Date.now();
    if (fark < 0) fark = 0;
    var sn = Math.floor(fark / 1000);
    sGun.textContent = String(Math.floor(sn / 86400));
    sSaat.textContent = ikiHane(Math.floor((sn % 86400) / 3600));
    sDakika.textContent = ikiHane(Math.floor((sn % 3600) / 60));
    sSaniye.textContent = ikiHane(sn % 60);
  }
  sayaciCiz();
  setInterval(sayaciCiz, 1000);

  /* ---------- katılım ---------- */
  var yanitlar = yerelOku("davet-rsvp");
  var gelenlerListe = document.getElementById("gelenler-liste");
  var gelenlerBos = document.getElementById("gelenler-bos");
  var toplamKisi = document.getElementById("toplam-kisi");
  var toplamYanit = document.getElementById("toplam-yanit");
  var rsvpForm = document.getElementById("rsvp-form");
  var rsvpMesaj = document.getElementById("rsvp-mesaj");

  function rsvpCiz() {
    gelenlerListe.textContent = "";
    var kisi = 0;
    yanitlar.forEach(function (y) {
      if (y.geliyor) kisi += y.kisi;
      var li = document.createElement("li");
      var b = document.createElement("b");
      b.textContent = y.ad;
      li.appendChild(b);
      var s = document.createElement("span");
      s.textContent = y.geliyor ? " · " + y.kisi + " kişi" : " · gelemiyor";
      li.appendChild(s);
      gelenlerListe.appendChild(li);
    });
    toplamKisi.textContent = String(kisi);
    toplamYanit.textContent = String(yanitlar.length);
    gelenlerBos.hidden = yanitlar.length > 0;
  }

  function rsvpTazele() {
    if (!cevrimici) return Promise.resolve();
    return listele("katilimlar", "olusturuldu.asc").then(function (satirlar) {
      yanitlar = satirlar.map(function (s) {
        return { ad: s.ad, geliyor: s.geliyor, kisi: s.kisi, mesaj: s.mesaj };
      });
      rsvpCiz();
    }).catch(function () {});
  }

  rsvpCiz();

  rsvpForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var adAlani = document.getElementById("rsvp-ad");
    var ad = adAlani.value.trim();
    if (ad.length < 2) { rsvpMesaj.textContent = "Lütfen adınızı yazın."; return; }

    var geliyor = document.getElementById("rsvp-durum-evet").checked;
    var kisi = parseInt(document.getElementById("rsvp-kisi").value, 10);
    if (!(kisi > 0)) kisi = 1;
    if (!geliyor) kisi = 0;
    var mesaj = document.getElementById("rsvp-not").value.trim();

    var dugme = rsvpForm.querySelector("button");
    dugme.disabled = true;
    rsvpMesaj.textContent = "Gönderiliyor...";
    adiHatirla(ad);

    var kayit = { ad: ad, geliyor: geliyor, kisi: kisi, mesaj: mesaj || null };

    function bitir() {
      dugme.disabled = false;
      rsvpForm.reset();
      document.getElementById("rsvp-durum-evet").checked = true;
      document.getElementById("rsvp-kisi").value = "1";
      rsvpMesaj.textContent = geliyor
        ? "Teşekkürler " + ad + ", sizi bekliyoruz."
        : "Haber verdiğiniz için teşekkürler " + ad + ".";
    }

    if (!cevrimici) {
      yanitlar.push(kayit);
      yerelYaz("davet-rsvp", yanitlar);
      rsvpCiz();
      bitir();
      return;
    }

    ekle("katilimlar", kayit)
      .then(rsvpTazele)
      .then(bitir)
      .catch(function () {
        dugme.disabled = false;
        rsvpMesaj.textContent = "Gönderilemedi. İnternetinizi kontrol edip tekrar deneyin.";
      });
  });

  /* ---------- çalma listesi ---------- */
  var sarkilar = yerelOku("davet-muzik");
  var muzikListe = document.getElementById("muzik-liste");
  var muzikBos = document.getElementById("muzik-bos");
  var muzikSayi = document.getElementById("muzik-sayi");
  var muzikForm = document.getElementById("muzik-form");
  var muzikMesaj = document.getElementById("muzik-mesaj");

  function muzikCiz() {
    muzikListe.textContent = "";
    sarkilar.forEach(function (s, i) {
      var li = document.createElement("li");
      var no = document.createElement("span");
      no.className = "no";
      no.textContent = i + 1 + ".";
      li.appendChild(no);
      var ad = document.createElement("span");
      ad.className = "ad";
      ad.textContent = s.sarki;
      li.appendChild(ad);
      if (s.sanatci) {
        var sa = document.createElement("span");
        sa.className = "sanatci";
        sa.textContent = s.sanatci;
        li.appendChild(sa);
      }
      if (s.kim) {
        var k = document.createElement("span");
        k.className = "ekleyen";
        k.textContent = s.kim;
        li.appendChild(k);
      }
      muzikListe.appendChild(li);
    });
    muzikSayi.textContent = String(sarkilar.length);
    muzikBos.hidden = sarkilar.length > 0;
  }

  function muzikTazele() {
    if (!cevrimici) return Promise.resolve();
    return listele("sarkilar", "olusturuldu.asc").then(function (satirlar) {
      sarkilar = satirlar.map(function (s) {
        return { sarki: s.sarki, sanatci: s.sanatci, kim: s.kim };
      });
      muzikCiz();
    }).catch(function () {});
  }

  muzikCiz();

  muzikForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var sarki = document.getElementById("muzik-sarki").value.trim();
    if (!sarki) { muzikMesaj.textContent = "Şarkı adını yazın."; return; }
    var sanatci = document.getElementById("muzik-sanatci").value.trim();
    var kim = document.getElementById("muzik-kim").value.trim();
    if (kim) adiHatirla(kim);

    var dugme = muzikForm.querySelector("button");
    dugme.disabled = true;
    muzikMesaj.textContent = "Ekleniyor...";

    var kayit = { sarki: sarki, sanatci: sanatci || null, kim: kim || null };

    function bitir() {
      dugme.disabled = false;
      muzikForm.reset();
      muzikMesaj.textContent = "\u201C" + sarki + "\u201D listeye eklendi.";
    }

    if (!cevrimici) {
      sarkilar.push(kayit);
      yerelYaz("davet-muzik", sarkilar);
      muzikCiz();
      bitir();
      return;
    }

    ekle("sarkilar", kayit)
      .then(muzikTazele)
      .then(bitir)
      .catch(function (hata) {
        dugme.disabled = false;
        muzikMesaj.textContent = hata.message === "tekrar"
          ? "Bu şarkı listede zaten var."
          : "Eklenemedi. Tekrar deneyin.";
      });
  });

  /* ---------- misafir fotoğrafları ---------- */
  var girdi = document.getElementById("foto-girdi");
  var birak = document.getElementById("birak-alani");
  var yuklenenListe = document.getElementById("yuklenen-liste");
  var yuklenenBos = document.getElementById("yuklenen-bos");
  var yuklemeMesaj = document.getElementById("yukleme-mesaj");
  var fotograflar = [];

  function adiHatirla(ad) {
    try { localStorage.setItem("davet-ad", ad); } catch (e) {}
  }
  function adiAl() {
    try { return localStorage.getItem("davet-ad") || ""; } catch (e) { return ""; }
  }

  function fotoCiz() {
    yuklenenListe.textContent = "";
    fotograflar.forEach(function (f) {
      var li = document.createElement("li");
      var img = document.createElement("img");
      img.src = f.url;
      img.alt = f.yukleyen ? f.yukleyen + " tarafından yüklenen fotoğraf" : "Misafir fotoğrafı";
      img.loading = "lazy";
      li.appendChild(img);
      yuklenenListe.appendChild(li);
    });
    yuklenenBos.hidden = fotograflar.length > 0;
  }

  function fotoTazele() {
    if (!cevrimici) return Promise.resolve();
    return listele("fotograflar", "olusturuldu.desc").then(function (satirlar) {
      fotograflar = satirlar.map(function (s) {
        return { url: depoGoster + encodeURIComponent(s.dosya), yukleyen: s.yukleyen };
      });
      fotoCiz();
    }).catch(function () {});
  }

  function kucult(dosya, enBuyukKenar, kalite) {
    return new Promise(function (coz) {
      if (!/^image\/(jpeg|png|webp)$/.test(dosya.type)) { coz(dosya); return; }
      var url = URL.createObjectURL(dosya);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var oran = Math.min(1, enBuyukKenar / Math.max(img.width, img.height));
        if (oran >= 1 && dosya.size < 900000) { coz(dosya); return; }
        var tuval = document.createElement("canvas");
        tuval.width = Math.max(1, Math.round(img.width * oran));
        tuval.height = Math.max(1, Math.round(img.height * oran));
        tuval.getContext("2d").drawImage(img, 0, 0, tuval.width, tuval.height);
        tuval.toBlob(function (parca) {
          coz(parca && parca.size < dosya.size ? parca : dosya);
        }, "image/jpeg", kalite);
      };
      img.onerror = function () { URL.revokeObjectURL(url); coz(dosya); };
      img.src = url;
    });
  }

  function uzanti(tip) {
    if (tip === "image/png") return ".png";
    if (tip === "image/webp") return ".webp";
    if (tip === "image/heic" || tip === "image/heif") return ".heic";
    return ".jpg";
  }

  function tekYukle(dosya) {
    return kucult(dosya, 1600, 0.82).then(function (parca) {
      var ad = Date.now().toString(36) + "-" +
        Math.random().toString(36).slice(2, 8) + uzanti(parca.type || dosya.type);
      return fetch(depoYukle + ad, {
        method: "POST",
        headers: basliklar({ "Content-Type": parca.type || "image/jpeg", "x-upsert": "false" }),
        body: parca
      }).then(function (y) {
        if (!y.ok) throw new Error("yükleme " + y.status);
        return ekle("fotograflar", { dosya: ad, yukleyen: adiAl() || null });
      });
    });
  }

  function fotoEkle(dosyalar) {
    var secilen = Array.prototype.filter.call(dosyalar, function (d) {
      return d.type.indexOf("image/") === 0;
    });
    if (!secilen.length) return;

    if (!cevrimici) {
      secilen.forEach(function (d) {
        fotograflar.unshift({ url: URL.createObjectURL(d), yukleyen: "" });
      });
      fotoCiz();
      yuklemeMesaj.textContent = secilen.length + " fotoğraf eklendi.";
      return;
    }

    yuklemeMesaj.textContent = secilen.length + " fotoğraf yükleniyor...";
    var tamam = 0, hatali = 0;
    var sira = Promise.resolve();
    secilen.forEach(function (d) {
      sira = sira.then(function () {
        return tekYukle(d).then(function () {
          tamam++;
          yuklemeMesaj.textContent = tamam + " / " + secilen.length + " yüklendi...";
        }).catch(function () { hatali++; });
      });
    });
    sira.then(fotoTazele).then(function () {
      yuklemeMesaj.textContent = hatali
        ? tamam + " fotoğraf yüklendi, " + hatali + " tanesi yüklenemedi."
        : tamam + " fotoğraf yüklendi. Teşekkürler!";
    });
  }

  girdi.addEventListener("change", function () {
    fotoEkle(this.files);
    this.value = "";
  });
  ["dragenter", "dragover"].forEach(function (olay) {
    birak.addEventListener(olay, function (e) {
      e.preventDefault();
      birak.classList.add("uzerinde");
    });
  });
  ["dragleave", "drop"].forEach(function (olay) {
    birak.addEventListener(olay, function (e) {
      e.preventDefault();
      birak.classList.remove("uzerinde");
    });
  });
  birak.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files) fotoEkle(e.dataTransfer.files);
  });

  /* ---------- sunucuya bağlan ---------- */
  fetch(api + "katilimlar?select=id&limit=1", { headers: basliklar() })
    .then(function (y) {
      if (!y.ok) throw new Error("bağlanamadı");
      cevrimici = true;
      return Promise.all([rsvpTazele(), muzikTazele(), fotoTazele()]);
    })
    .then(function () {
      setInterval(function () {
        if (document.hidden) return;
        rsvpTazele();
        muzikTazele();
        fotoTazele();
      }, YENILEME_MS);
    })
    .catch(function () {
      cevrimici = false;
    });
})();
