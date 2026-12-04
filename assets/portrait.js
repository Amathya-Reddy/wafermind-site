"use strict";
const profile = window.PORTFOLIO;
if (profile?.name) {
  for (const element of document.querySelectorAll("[data-name]")) {
    element.textContent = profile.name + (element.closest("h1") ? "." : "");
  }
  document.title = profile.name + " | Personal portfolio";
  document.querySelector(".subject").alt = "Portrait of " + profile.name;
  document.querySelector(".wordmark").setAttribute("aria-label", profile.name + ", home");
  if (profile.intro) document.getElementById("intro-copy").textContent = profile.intro;
  if (profile.about) document.getElementById("about-copy").textContent = profile.about;
  if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(profile.email || "")) {
    const contact = document.getElementById("contact-link");
    contact.href = "mailto:" + profile.email;
    contact.hidden = false;
  }
  for (const project of profile.projects || []) {
    try {
      const url = new URL(project.url);
      if (!/^https?:$/.test(url.protocol) || !project.title) continue;
      const link = document.createElement("a");
      const item = document.createElement("li");
      link.href = url.href;
      link.textContent = project.title;
      item.append(link);
      document.getElementById("work-list").append(item);
      document.getElementById("work").hidden = false;
    } catch {}
  }
}
const stage = document.getElementById("stage");
const greeting = document.getElementById("greeting");
const hello = document.getElementById("hello");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const pose = [0, 0, 1];
const target = [0, 0, 1];
let request = 0;
let pulseTimeout;
function animate() {
  request = 0;
  for (let i = 0; i < pose.length; i++) pose[i] += (target[i] - pose[i]) * .17;
  const [x, y, zoom] = pose;
  stage.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
  stage.style.setProperty("--ry", (x * 10).toFixed(2) + "deg");
  stage.style.setProperty("--x", (x * 13).toFixed(2) + "px");
  stage.style.setProperty("--y", (y * 9).toFixed(2) + "px");
  stage.style.setProperty("--glow", (x * 31).toFixed(2) + "px");
  stage.style.setProperty("--pulse", zoom.toFixed(4));
  if (pose.some((value, index) => Math.abs(value - target[index]) > .002)) start();
}
function start() { if (!request && !reduce.matches) request = requestAnimationFrame(animate); }
function point(event) {
  if (event.pointerType === "touch" && !event.buttons) return;
  const rect = stage.getBoundingClientRect();
  const clamp = n => Math.max(-1, Math.min(n, 1));
  target[0] = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1);
  target[1] = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1);
  start();
}
function reset() { target[0] = 0; target[1] = 0; start(); }
function greet() {
  const open = hello.getAttribute("aria-pressed") === "true";
  hello.setAttribute("aria-pressed", String(!open));
  greeting.textContent = open ? "" : "Hey, glad you’re here!";
  clearTimeout(pulseTimeout);
  target[2] = open ? 1 : 1.055;
  start();
  if (!open) pulseTimeout = setTimeout(() => { target[2] = 1; start(); }, 280);
}
stage.addEventListener("pointerdown", point);
stage.addEventListener("pointermove", point);
stage.addEventListener("pointerleave", reset);
stage.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") reset(); });
stage.addEventListener("pointercancel", reset);
hello.addEventListener("click", greet);
