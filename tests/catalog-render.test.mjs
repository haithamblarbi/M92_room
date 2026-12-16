import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('all catalog cards, render without exceptions', async () => {
  const server = await createServer({ configFile: './vite.config.js', server: { middlewareMode: true }, appType: 'custom' });
  try {
    const [{ games }, { GameCard }] = await Promise.all([
      server.ssrLoadModule('/src/catalog.jsx'),
      server.ssrLoadModule('/src/GameCard.jsx')
    ]);
    assert.equal(games.length, 17);
    const markup = renderToStaticMarkup(React.createElement('div', null, games.map((game, index) => React.createElement(GameCard, { key: game.id, game, index }))));
    assert.equal((markup.match(/class="game-card"/g) || []).length, 17);
    for (const game of games) assert.ok(markup.includes(game.title), game.id);
    assert.match(markup, /الروليت/);
  } finally {
    await server.close();
  }
});
