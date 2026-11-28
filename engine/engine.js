"use strict";

const root = document.querySelector("#app");
const header = document.querySelector("#header");
const footer = document.querySelector("#footer");

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function readJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

function safeURL(value) {
  try {
    const url = new URL(value, location.href);
    return ["https:", "http:"].includes(url.protocol)
      ? url.href : null;
  } catch {
    return null;
  }
}


// Media & Visual Content — 0.1.2

function localized(value, language) {
  if (typeof value === "string") return value;
  return value?.[language] || value?.en || "";
}

function projectTitle(project, language) {
  return localized(project.titles, language)
    || project.title;
}

function openImage(src, alt, caption, language) {
  const dialog = element("dialog", undefined, "media-dialog");
  const close = element("button", "×", "media-close");

  close.type = "button";
  close.setAttribute("aria-label",
    language === "fi" ? "Sulje kuva" : "Close image");

  const image = element("img");
  image.src = src;
  image.alt = alt;

  dialog.setAttribute("aria-label",
    caption || alt ||
    (language === "fi" ? "Projektikuva" : "Project image"));

  dialog.append(close, image);

  if (caption) {
    dialog.append(element("p", caption, "media-dialog-caption"));
  }

  close.onclick = () => dialog.close();

  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });

  dialog.addEventListener("close", () => dialog.remove());

  document.body.append(dialog);
  dialog.showModal();
  close.focus();
}

function renderMedia(project, language) {
  const media = project.media;

  if (!media || !media.src) return null;

  const src = safeURL(media.src);
  if (!src) return null;

  const alt = localized(media.alt, language);
  const caption = localized(media.caption, language);

  const figure = element("figure", undefined, "project-media");
  const button = element("button", undefined, "media-preview");
  const image = element("img");

  button.type = "button";
  button.setAttribute("aria-label",
    (language === "fi" ? "Suurenna kuva: " : "Enlarge image: ")
    + projectTitle(project, language));

  image.loading = "lazy";
  image.decoding = "async";
  image.alt = alt;

  image.addEventListener("error", () => figure.remove(), {
    once: true
  });

  const indicator = element("span", "⤢", "media-indicator");
  indicator.setAttribute("aria-hidden", "true");

  button.append(image, indicator);
  button.onclick = () => openImage(src, alt, caption, language);

  figure.append(button);

  if (caption) {
    figure.append(element("figcaption", caption));
  }

  image.src = src;
  return figure;
}

async function start() {
  const [config, projects] = await Promise.all([
    readJSON("content/config.json"),
    readJSON("content/projects.json")
  ]);

  let language = config.defaultLanguage;
  try {
    const saved = localStorage.getItem("portfolio-language");
    if (config.languages.includes(saved)) language = saved;
  } catch {}

  let renderId = 0;

  async function render() {
    const current = ++renderId;
    const selected = language;
    const content = await readJSON(`content/${selected}.json`);
    if (current !== renderId) return;

    document.documentElement.lang = selected;
    document.title = config.name + config.suffix +
      " — " + content.identity;

    header.replaceChildren();
    root.replaceChildren();
    footer.replaceChildren();

    const brand = element("a", config.name, "brand");
    brand.href = "#home";
    brand.append(element("span", config.suffix));
    header.append(brand);

    const languages = element("div", undefined, "languages");

    for (const code of config.languages) {
      const button = element("button", code.toUpperCase());
      button.type = "button";
      button.lang = code;
      button.setAttribute("aria-pressed", String(code === selected));
      button.onclick = async () => {
        language = code;
        try {
          localStorage.setItem("portfolio-language", code);
        } catch {}
        try {
          await render();
          header.querySelector(`[lang="${code}"]`)?.focus();
        } catch (error) {
          showError(error);
        }
      };
      languages.append(button);
    }

    header.append(languages);

    const hero = element("section", undefined, "hero");
    hero.id = "home";
    hero.append(
      element("p", content.location, "eyebrow"),
      element("h1", content.slogan),
      element("p", content.identity, "identity"),
      element("p", content.disciplines, "disciplines"),
      element("p", content.intro, "intro")
    );
    root.append(hero);

    const nav = element("nav");
    nav.setAttribute("aria-label",
      selected === "fi" ? "Päävalikko" : "Main navigation");

    for (const item of content.sections) {
      const link = element("a", item.title);
      link.href = "#" + item.id;
      nav.append(link);
    }
    root.append(nav);

    for (const item of content.sections) {
      const section = element("section", undefined, "section");
      section.id = item.id;
      section.append(
        element("h2", item.title),
        element("p", item.description, "description")
      );

      for (const paragraph of item.paragraphs || []) {
        section.append(element("p", paragraph));
      }

      const grid = element("div", undefined, "projects");

      for (const project of projects.filter(p => p.section === item.id)) {
        const card = element("article", undefined, "project");
        const media = renderMedia(project, selected);
        if (media) card.append(media);

        card.append(
          element("p", project.year, "eyebrow"),
          element("h3", projectTitle(project, selected)),
          element("p", project[selected])
        );

        const url = project.url && safeURL(project.url);
        if (url) {
          const link = element("a",
            selected === "fi" ? "Tutustu ↗" : "Explore ↗");
          link.href = url;
          card.append(link);
        }
        grid.append(card);
      }
      if (grid.children.length) section.append(grid);

      if (item.id === "collaborate" && config.contact?.email) {
        const contact = element("div", undefined, "contact-block");

        const link = element("a",
          selected === "fi" ? "Ota yhteyttä ↗" : "Get in touch ↗",
          "contact-link");

        link.href = "mailto:" + config.contact.email;

        contact.append(
          link,
          element("p", config.contact.email, "contact-email")
        );

        section.append(contact);
      }

      root.append(section);
    }

    const artist = element("a", content.artistLink + " ↗");
    artist.href = safeURL(config.artistUrl);
    footer.append(
      artist,
      element("p", config.creator),
      element("p", "Portfolio Engine " + config.version, "version")
    );
  }

  await render();

  if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}

function showError(error) {
  console.error(error);
  root.textContent = "Content could not be loaded. / Sisältöä ei voitu ladata.";
}

start().catch(showError);
