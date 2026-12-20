/* Betrayer's Chariot: the service-worker entry. It sits at the game's root so its scope covers index.html
 * (a worker can only control its own folder and below); the worker itself is app/sw.js. ui.js registers this
 * file only when the page is top-level on https or localhost, never inside the claude.ai artifact frame. */
importScripts('app/sw.js');
