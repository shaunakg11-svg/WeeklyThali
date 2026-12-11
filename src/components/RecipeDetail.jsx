import React, { useEffect, useState } from 'react';
import { FoodImage } from './ui';
import { findRecipeVideo, getCachedVideo } from '../utils/youtube';

// Rough macro split from kcal + protein. Carbs/fats aren't in the dish data, so these are estimates.
const estimateMacros = (dish) => {
  const kcal = dish.kcal || 0;
  const protein = dish.protein || 0;
  const rest = Math.max(0, kcal - protein * 4);
  const carbShare = dish.carbHeavy ? 0.65 : dish.proteinHeavy ? 0.4 : 0.55;
  const carbs = Math.round((rest * carbShare) / 4);
  const fats = Math.round((rest * (1 - carbShare)) / 9);
  return { carbs, fats };
};

export default function RecipeDetail({ dish, serves = 1, onClose, onSwap, batch }) {
  const [video, setVideo] = useState(() => getCachedVideo(dish?.name)?.url || null);
  const [lookingUp, setLookingUp] = useState(!video);

  useEffect(() => {
    if (!dish || video) return undefined;
    let alive = true;
    findRecipeVideo(dish.name).then((url) => {
      if (!alive) return;
      setVideo(url);
      setLookingUp(false);
    });
    return () => { alive = false; };
  }, [dish, video]);

  if (!dish) return null;
  const { carbs, fats } = estimateMacros(dish);
  const macros = [
    { icon: '💪', label: 'Protein', value: `${dish.protein}g` },
    { icon: '🌾', label: 'Carbs', value: `~${carbs}g` },
    { icon: '🥑', label: 'Fats', value: `~${fats}g` },
    { icon: '🔥', label: 'kcal', value: dish.kcal },
    { icon: '🍽️', label: 'Serves', value: serves },
    { icon: '⏱️', label: 'Time', value: `${dish.prep} min` },
  ];

  return (
    <div className="recipe-overlay" role="dialog" aria-modal="true" aria-label={dish.name}>
      <div className="recipe-sheet">
        <div className="recipe-hero">
          <FoodImage name={dish.name} w={800} h={480} rounded={0} style={{ width: '100%', height: 240 }} />
          <button className="recipe-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="recipe-body">
          <div className="recipe-tags">
            <span className="badge">{dish.category}</span>
            {dish.cuisine && dish.cuisine !== 'indian' && <span className="badge badge-soft">{dish.cuisine}</span>}
            {dish.fasting && <span className="badge badge-soft">Vrat</span>}
          </div>
          <h1 className="display recipe-title">{dish.name}</h1>
          {batch && <p className="batch-note">From Sunday batch — reheat 5 min</p>}
          {dish.fridgeNote && <p className="subtitle">{dish.fridgeNote}</p>}

          <div className="macro-grid">
            {macros.map((m) => (
              <div key={m.label} className="macro-cell">
                <span className="macro-icon" aria-hidden>{m.icon}</span>
                <span className="macro-value">{m.value}</span>
                <span className="macro-label">{m.label}</span>
              </div>
            ))}
          </div>
          <p className="fineprint">Carbs and fats are estimates.</p>

          {dish.groceries?.length > 0 && (
            <>
              <h2 className="section-title">Ingredients</h2>
              <ul className="ingredient-list">
                {dish.groceries.map((g) => (
                  <li key={g}>
                    <FoodImage name={g} w={64} h={64} rounded={8} style={{ width: 32, height: 32 }} />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="recipe-actions">
            {onSwap && (
              <button className="btn btn-secondary btn-block" onClick={onSwap}>Swap this meal</button>
            )}
            {video ? (
              <a className="btn btn-primary btn-block" href={video} target="_blank" rel="noopener noreferrer">
                ▶ Watch recipe video
              </a>
            ) : lookingUp ? (
              <button className="btn btn-ghost btn-block" disabled>Finding a video…</button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
