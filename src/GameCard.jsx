import React, { useEffect, useRef } from 'react';
import { ArrowLeft, Clock3, Play, Users } from 'lucide-react';
import { Num } from './Num.jsx';
import { readValidatedStorage } from './storage.js';
import { mountTile } from './motion/tiles.js';

export function GameCard({ game, onOpen = () => {}, index = 0, wide = false }) {
  const root = useRef(null), svg = useRef(null);
  const cover = readValidatedStorage('m92_game_covers', {}, 'cover-map')[game.id] || '';
  const theme = readValidatedStorage('m92_game_themes', {}, 'theme-map')[game.id] || '';
  useEffect(() => (cover || !svg.current ? undefined : mountTile(svg.current, game.id, root.current)), [game.id, cover]);
  return (
    <button ref={root} type="button" className={wide ? 'game-card wide' : 'game-card'} style={theme ? { '--accent': theme } : undefined} onClick={() => onOpen(game)}>
      <span className="card-stage">
        {cover ? <img className="card-cover" src={cover} alt="" /> : <svg ref={svg} viewBox="0 0 200 140" aria-hidden="true" />}
        <span className="art-index" dir="ltr">{String(index + 1).padStart(2, '0')}</span>
      </span>
      <span className="card-body">
        <span className="card-title-row"><span className="card-title">{game.title}</span><span className="tag">{game.tag}</span></span>
        <span className="card-sub">{game.subtitle}</span>
        <span className="card-meta"><span><Users size={13} /><Num>{game.players}</Num></span><span><Clock3 size={13} /><Num>{game.time}</Num></span><ArrowLeft className="card-arrow" size={16} /><span className="card-play"><Play size={13} />العب الآن</span></span>
      </span>
    </button>
  );
}
