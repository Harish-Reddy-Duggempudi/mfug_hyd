/**
 * NEWSLETTER SUBSCRIPTION LOGIC
 */
const NEWSLETTER_API_URL = 'https://script.google.com/macros/s/AKfycbwJZ4hNj06p02ykAxHyVs93fjqpO78XcXou99Xiz2CRMqcPwTTW6bbzutoLExS3dmT6/exec';
const newsletterForm = document.getElementById('newsletter-form');
const newsletterFeedback = document.getElementById('newsletter-feedback');

if (newsletterForm) {
  newsletterForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const emailInput = newsletterForm.querySelector('input[name="email"]');
    const email = String(emailInput?.value || '').trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Show loading message immediately
    if (newsletterFeedback) {
      newsletterFeedback.textContent = '⏳ Submitting your email...';
      newsletterFeedback.classList.remove('text-green-400', 'text-red-400');
      newsletterFeedback.classList.add('text-gray-300');
      newsletterFeedback.classList.remove('hidden');
    }

    if (!email) {
      if (newsletterFeedback) {
        newsletterFeedback.textContent = 'Please enter your email address.';
        newsletterFeedback.classList.add('text-red-400');
        newsletterFeedback.classList.remove('text-gray-300');
      }
      return;
    }

    // Improved email validation
    if (!emailPattern.test(email)) {
      if (newsletterFeedback) {
        newsletterFeedback.textContent = 'Enter a valid email.';
        newsletterFeedback.classList.add('text-red-400');
        newsletterFeedback.classList.remove('text-gray-300');
      }
      return;
    }

    if (!NEWSLETTER_API_URL) {
      if (newsletterFeedback) {
        newsletterFeedback.textContent = 'Newsletter API is not configured.';
        newsletterFeedback.classList.add('text-red-400');
        newsletterFeedback.classList.remove('text-gray-300');
      }
      return;
    }

    try {
      // Add fetch timeout
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 10000);

      const response = await fetch(NEWSLETTER_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          action: 'newsletter',
          email,
          source: 'website-home'
        }),
        signal: controller.signal
      });

      const result = await response.json();

      if (response.ok) {
        newsletterForm.reset();
        if (newsletterFeedback) {
          if (result?.message === 'You are already subscribed.' || result?.message === "👍 You're already part of the MFUGH newsletter!") {
            newsletterFeedback.textContent = "👍 You're already part of the MFUGH newsletter!";
            newsletterFeedback.classList.add('text-green-400');
            newsletterFeedback.classList.remove('text-gray-300');
            newsletterFeedback.classList.remove('hidden');
            setTimeout(() => newsletterFeedback.classList.add('hidden'), 5000);
          } else {
            newsletterFeedback.textContent = "✅ Welcome to MFUGH community 🚀 Check your email for the welcome message!";
            newsletterFeedback.classList.add('text-green-400');
            newsletterFeedback.classList.remove('text-gray-300');
            newsletterFeedback.classList.remove('hidden');
            setTimeout(() => newsletterFeedback.classList.add('hidden'), 5000);
          }
        }
        return;
      }

      if (newsletterFeedback) {
        newsletterFeedback.textContent = result?.message || 'Unable to subscribe right now. Please try again.';
        newsletterFeedback.classList.add('text-red-400');
        newsletterFeedback.classList.remove('text-gray-300');
        newsletterFeedback.classList.remove('hidden');
      }
    } catch {
      if (newsletterFeedback) {
        newsletterFeedback.textContent = 'Oops! A network error occurred. Please try again.';
        newsletterFeedback.classList.add('text-red-400');
        newsletterFeedback.classList.remove('text-gray-300');
        newsletterFeedback.classList.remove('hidden');
      }
    }
  });
}
/***********************
 HAMBURGER MENU
***********************/
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobile-menu');
let menuOpen = false;

hamburger.addEventListener('click', () => {
  menuOpen = !menuOpen;
  mobileMenu.classList.toggle('hidden', !menuOpen);

  const lines = hamburger.querySelectorAll('.hamburger-line');
  if (menuOpen) {
    lines[0].style.transform = 'translateY(8px) rotate(45deg)';
    lines[1].style.opacity = '0';
    lines[2].style.transform = 'translateY(-8px) rotate(-45deg)';
  } else {
    lines.forEach(l => {
      l.style.transform = '';
      l.style.opacity = '';
    });
  }
});

document.querySelectorAll('#mobile-menu a').forEach(a =>
  a.addEventListener('click', () => {
    if (menuOpen) hamburger.click();
  })
);

/***********************
 FOOTER YEAR
***********************/
document.getElementById('year').textContent = new Date().getFullYear();

/***********************
 AOS SIMPLE
***********************/
const aosElems = document.querySelectorAll('[data-aos], .aos-init');

const io = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('aos-animate');
      io.unobserve(entry.target);
    }
  });
},{ threshold: 0.12 });

aosElems.forEach(el => io.observe(el));

/***********************
 EVENTS FETCH
***********************/
fetch('data/events.json')
  .then(res => res.json())
  .then(events => {

    const upcomingBox = document.getElementById("upcoming-events");
    const pastBox = document.getElementById("past-events-container");
    const today = new Date();

    upcomingBox.innerHTML = "";
    pastBox.innerHTML = "";

    events.sort((a,b) => new Date(b.date) - new Date(a.date));

    events.forEach((e,i) => {

      const eventDate = new Date(e.date);
      const isUpcoming = eventDate >= today;

      const card = document.createElement("article");
      card.className = "bg-[var(--card-bg)] rounded-2xl p-3 past-item";
      card.dataset.year = e.year;

      let actions = "";

      if (isUpcoming) {
        actions = `
          <div class="mt-3 flex justify-between">
            <div>
              <div class="text-xs text-gray-400">Starts In</div>
              <div id="countdown-${i}" class="mono text-white"></div>
            </div>
            <div class="flex gap-2">
              <a href="${e.register || e.knowMore}" target="_blank"
                 class="px-3 py-1 bg-cyan-400 text-black rounded text-sm">Register</a>
              <a href="${e.knowMore}" target="_blank"
                 class="text-cyan-300 text-sm">Know More</a>
            </div>
          </div>`;
      } else {
        const instagramReelLink = e.instagramReel || e.reel || "";
        actions = `
          <div class="mt-2 flex gap-3 text-sm">
            <a href="${e.knowMore}" target="_blank" class="text-cyan-300">Know More</a>
            ${e.photos ? `<a href="${e.photos}" target="_blank" rel="noopener" class="text-sm px-3 py-1 rounded border border-emerald-400/40 text-emerald-300 font-medium hover:bg-emerald-400 hover:text-black transition-all">Photos</a>` : ""}
            ${e.recording ? `<a href="${e.recording}" target="_blank" rel="noopener" class="text-sm px-3 py-1 rounded border border-violet-400/40 text-violet-300 font-medium hover:bg-violet-400 hover:text-black transition-all">Recording</a>` : ""}
            ${instagramReelLink ? `<a href="${instagramReelLink}" target="_blank" rel="noopener" class="px-3 py-1 rounded border border-pink-400/40 text-pink-300 font-medium hover:bg-pink-400 hover:text-black transition-all">Instagram Reel</a>` : ""}
          </div>`;
      }

      card.innerHTML = `
        <img src="${e.image}" alt="${e.title}" loading="lazy" class="w-full h-44 object-cover rounded-md hover-zoom">
        <h4 class="mt-3 font-semibold text-white">${e.title}</h4>
        <p class="text-xs text-gray-400">${e.displayDate} • ${e.location}</p>
        ${actions}
      `;

      if (isUpcoming) {
        upcomingBox.appendChild(card);
        startCountdown(`countdown-${i}`, eventDate);
      } else {
        pastBox.appendChild(card);
      }
    });

    if (upcomingBox.children.length === 0) {
      upcomingBox.innerHTML = `<p class="text-gray-400">No upcoming events yet 🚀</p>`;
    }
  });

/***********************
 COUNTDOWN
***********************/
function startCountdown(id, targetDate) {
  const el = document.getElementById(id);
  if (!el) return;

  setInterval(() => {
    let diff = targetDate - new Date();
    if (diff <= 0) return el.textContent = "Finished";

    const d = Math.floor(diff/(1000*60*60*24));
    const h = Math.floor(diff/(1000*60*60)%24);
    const m = Math.floor(diff/(1000*60)%60);
    const s = Math.floor(diff/1000%60);

    el.textContent = `${d}d ${h}h ${m}m ${s}s`;
  },1000);
}

/***********************
 YEAR FILTER
***********************/
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const year = btn.dataset.filter;

    document.querySelectorAll('.past-item').forEach(card => {
      card.style.display =
        year === "all" || card.dataset.year === year ? "" : "none";
    });
  });
});

/***********************
 GALLERY + LIGHTBOX
***********************/
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const closeBtn = document.getElementById("closeLightbox");

fetch('data/gallery.json')
  .then(res => res.json())
  .then(images => {

    const galleryBox = document.getElementById("home-gallery");

    images.filter(i => i.featured).slice(0,20).forEach(img => {

      const imageEl = document.createElement("img");
      imageEl.src = img.image;
      imageEl.className = "gallery-img w-full mb-4 rounded-lg hover-zoom cursor-pointer";

      galleryBox.appendChild(imageEl);

      imageEl.addEventListener("click", () => {
        lightbox.classList.remove("hidden");
        lightboxImg.src = imageEl.src;
      });

    });
  });

closeBtn.addEventListener("click", () => {
  lightbox.classList.add("hidden");
});

lightbox.addEventListener("click", e => {
  if (e.target === lightbox) lightbox.classList.add("hidden");
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") lightbox.classList.add("hidden");
});

/***********************
 SPONSORS
***********************/
fetch('data/sponsors.json')
  .then(res => res.json())
  .then(sponsors => {

    const box = document.getElementById("sponsors-container");

    sponsors.forEach(s => {
      const a = document.createElement("a");
      a.href = s.link;
      a.target = "_blank";
      a.className = "p-3 bg-white/5 rounded-lg flex justify-center";

      const img = document.createElement("img");
      img.src = s.image;
      img.className = "h-16 object-contain";

      a.appendChild(img);
      box.appendChild(a);
    });
  });
