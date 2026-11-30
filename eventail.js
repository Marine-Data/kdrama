// Éventail qui s'ouvre en grand quand un drama devient chef-d'œuvre : le papier se déplie
// derrière la baguette, quelques pétales de prunier tombent, puis tout s'efface.
import { esc } from './main.js';

export function celebrerChefDoeuvre(titre) {
  document.querySelector(".eventail-fete")?.remove();
  const petales = Array.from({ length: 12 }, (_, i) =>
    `<i class="petale" style="--x:${(i * 37) % 100}%; --d:${(i % 5) * 0.35 + 0.9}s; --r:${(i * 53) % 360}deg;"></i>`).join("");
  const el = document.createElement("div");
  el.className = "eventail-fete";
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="eventail">
      <img class="eventail-papier" src="./images/eventail.svg" alt="">
      <span class="eventail-baguette"></span>
    </div>
    <p class="eventail-mention">Chef-d'œuvre</p>
    <p class="eventail-titre">${esc(titre || "")}</p>
    ${petales}`;
  document.body.appendChild(el);
  const fermer = () => { el.classList.add("sortie"); setTimeout(() => el.remove(), 500); };
  el.addEventListener("click", fermer);
  setTimeout(fermer, 3800);
}
