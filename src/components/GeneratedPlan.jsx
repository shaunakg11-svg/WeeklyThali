import React, { useState, useMemo } from 'react';
import {
  DAYS, SLOTS,
  swapDish,
  buildPrepTimeline,
  buildGroceryList,
  weeklyAverage,
} from '../utils/planner';
import { appsForLocation, resolveGroceryApp } from '../data/groceryApps';
import {
  getGroceryDone, saveGroceryDone, getBrandDefaults, saveBrandDefault, getCookHistory,
} from '../utils/storage';
import { FoodImage } from './ui';
import RecipeDetail from './RecipeDetail';

const SUBTABS = [
  { id: 'plan', label: 'Plan' },
  { id: 'prep', label: 'Prep' },
  { id: 'grocery', label: 'Grocery' },
];

const MAX_TABS = 10;

const BRANDS_BY_CATEGORY = {
  curd: ['Amul', 'Mother Dairy', 'Spurthi', 'Nestle', 'Local'],
  milk: ['Amul', 'Mother Dairy', 'Heritage', 'Nandini', 'Local'],
  paneer: ['Amul', 'Mother Dairy', 'Govardhan', 'Local'],
  butter: ['Amul', 'Mother Dairy', 'Britannia', 'Local'],
  cream: ['Amul', 'Mother Dairy', 'Nestle', 'Local'],
  ghee: ['Amul', 'Patanjali', 'Aashirvaad', 'Mother Dairy', 'Local'],
  bread: ['Britannia', 'Modern', 'Harvest Gold', 'Local'],
  rice: ['India Gate', 'Daawat', 'Fortune', 'Kohinoor', 'Local'],
  flour: ['Aashirvaad', 'Pillsbury', 'Fortune', 'Patanjali'],
  oil: ['Fortune', 'Saffola', 'Sundrop', 'Patanjali'],
  dal: ['Tata Sampann', 'Fortune', 'Aashirvaad', '24 Mantra'],
  chickpeas: ['Tata Sampann', 'Fortune', '24 Mantra', 'Aashirvaad'],
  rajma: ['Tata Sampann', 'Fortune', '24 Mantra'],
  chicken: ['Licious', 'TenderCuts', 'FreshToHome', 'Local'],
  fish: ['Licious', 'FreshToHome', 'Local'],
  mutton: ['Licious', 'TenderCuts', 'FreshToHome', 'Local'],
  eggs: ['Suguna', 'Eggoz', 'Happy Hens', 'Local'],
  produce: ['Local', 'FreshToHome', 'Organic'],
  spices: ['MDH', 'Everest', 'Tata Sampann', 'Catch'],
};

const inferCategory = (name) => {
  const n = name.toLowerCase();
  if (/curd|yogurt|dahi/.test(n)) return 'curd';
  if (/milk/.test(n) && !/buttermilk/.test(n)) return 'milk';
  if (/paneer/.test(n)) return 'paneer';
  if (/butter/.test(n) && !/buttermilk/.test(n)) return 'butter';
  if (/cream/.test(n)) return 'cream';
  if (/ghee/.test(n)) return 'ghee';
  if (/bread|pav|naan/.test(n)) return 'bread';
  if (/rice|poha|rava|sabudana|samak/.test(n)) return 'rice';
  if (/flour|maida|atta|wheat|besan|singhara|kuttu|rajgira/.test(n)) return 'flour';
  if (/\boil\b/.test(n)) return 'oil';
  if (/\bdal\b|moong|toor|urad|masoor/.test(n)) return 'dal';
  if (/chickpea|chole|kabuli/.test(n)) return 'chickpeas';
  if (/rajma|kidney/.test(n)) return 'rajma';
  if (/chicken/.test(n)) return 'chicken';
  if (/\bfish\b/.test(n)) return 'fish';
  if (/mutton/.test(n)) return 'mutton';
  if (/\begg\b|\beggs\b/.test(n) && !/eggplant/.test(n)) return 'eggs';
  if (/onion|potato|tomato|carrot|cabbage|radish|cauliflower|spinach|methi|okra|eggplant|peas|capsicum|coriander|mint|lemon|ginger|garlic|fruit|banana|mango|cucumber|gourd|tinda|karela|baingan|bottle gourd|mixed vegetables|mustard greens|sprouts|corn/.test(n)) return 'produce';
  if (/masala|powder|jeera|turmeric|chilli|pepper|cardamom|mustard seeds|curry leaves|tandoori|chole masala|garam masala|biryani masala|kadhai/.test(n)) return 'spices';
  return null;
};

const inferPack = (name) => {
  const n = name.toLowerCase();
  if (/onion|potato|tomato|carrot|cabbage|radish|cauliflower|gourd|mixed vegetables/.test(n)) return '1kg';
  if (/curd|yogurt|dahi/.test(n)) return '500g';
  if (/milk/.test(n) && !/buttermilk/.test(n)) return '1L';
  if (/paneer/.test(n)) return '200g';
  if (/butter/.test(n) && !/buttermilk/.test(n)) return '100g';
  if (/cream/.test(n)) return '200ml';
  if (/ghee/.test(n)) return '500g';
  if (/bread|pav/.test(n)) return '1 pack';
  if (/rice|flour|atta|maida|besan|sabudana|sooji|rava/.test(n)) return '1kg';
  if (/\boil\b/.test(n)) return '1L';
  if (/\bdal\b|moong|toor|urad|masoor|chickpea|rajma/.test(n)) return '500g';
  if (/chicken|mutton|fish/.test(n)) return '500g';
  if (/\begg\b|\beggs\b/.test(n) && !/eggplant/.test(n)) return '6 pcs';
  return '1 unit';
};

const brandsFor = (name) => {
  const cat = inferCategory(name);
  return cat ? BRANDS_BY_CATEGORY[cat] || [] : [];
};

const defaultBrandFor = (name) => {
  const opts = brandsFor(name);
  return opts.length ? opts[0] : '';
};

const dietTags = (dish) => {
  const tags = [];
  if (dish.proteinHeavy || dish.protein >= 15) tags.push('High-protein');
  if (dish.diet === 'veg') tags.push('Veg');
  if (dish.kcal < 350) tags.push('Light');
  if (dish.fasting) tags.push('Vrat');
  return tags.slice(0, 3);
};

export const MealCard = ({ dish, dayLabel, slot, eatOut, batch, onOpen, onSwap }) => {
  if (eatOut) {
    return (
      <div className="meal-card meal-card-out">
        <div className="meal-thumb meal-thumb-out" aria-hidden>🍽️</div>
        <div className="meal-card-info">
          <div className="meal-card-meta"><span className="day-badge">{dayLabel}</span><span className="meal-slot">{slot}</span></div>
          <div className="meal-card-name">Eating out</div>
          <div className="meal-card-sub">Enjoy — nothing to cook.</div>
        </div>
      </div>
    );
  }
  if (!dish) {
    return (
      <div className="meal-card meal-card-out">
        <div className="meal-thumb meal-thumb-out" aria-hidden>·</div>
        <div className="meal-card-info">
          <div className="meal-card-meta"><span className="day-badge">{dayLabel}</span><span className="meal-slot">{slot}</span></div>
          <div className="meal-card-name muted">No dish available</div>
          <div className="meal-card-sub">Turn on more dishes in the library.</div>
        </div>
      </div>
    );
  }
  return (
    <div className="meal-card" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(); }}>
      <FoodImage name={dish.name} w={160} h={160} rounded={14} style={{ width: 64, height: 64 }} />
      <div className="meal-card-info">
        <div className="meal-card-meta">
          <span className="day-badge">{dayLabel}</span>
          <span className="meal-slot">{slot}</span>
          <span className="meal-time">⏱ {batch ? 5 : dish.prep} min</span>
        </div>
        <div className="meal-card-name">{dish.name}</div>
        {batch ? (
          <div className="batch-note">From Sunday batch — reheat 5 min</div>
        ) : (
          <div className="meal-tags">
            {dietTags(dish).map((t) => <span key={t} className="meal-tag">{t}</span>)}
          </div>
        )}
      </div>
      {onSwap && (
        <button
          className="swap-btn"
          onClick={(e) => { e.stopPropagation(); onSwap(); }}
          aria-label={`Swap ${dish.name}`}
        >
          Swap
        </button>
      )}
    </div>
  );
};

export default function GeneratedPlan({
  profile, plan, insight, loadingInsight, onUpdatePlan, onGoHome, onRegenerate, batchPlan,
}) {
  const [sub, setSub] = useState('plan');
  const [done, setDone] = useState(getGroceryDone());
  const [cartOpen, setCartOpen] = useState(false);
  const [brandOverrides, setBrandOverrides] = useState(getBrandDefaults);
  const [appId, setAppId] = useState(profile.groceryApp);
  const [toast, setToast] = useState('');
  const [detail, setDetail] = useState(null); // { dayIdx, slot }

  const grocery = useMemo(() => (plan ? buildGroceryList(plan) : []), [plan]);
  const timeline = useMemo(() => (plan ? buildPrepTimeline(plan) : []), [plan]);
  const weekly = useMemo(() => (plan ? weeklyAverage(plan) : null), [plan]);

  const showToast = (t, ms = 2600) => {
    setToast(t);
    setTimeout(() => setToast(''), ms);
  };

  if (!plan) {
    return (
      <div className="screen">
        <div className="empty-hero">
          <FoodImage name="healthy meal table" w={800} h={500} rounded={20} style={{ width: '100%', height: 200 }} />
          <h1 className="display">No plan yet</h1>
          <p className="subtitle">Generate one from Home — it takes a few seconds.</p>
          <button className="btn-cta" onClick={onGoHome}>Go to Home</button>
        </div>
      </div>
    );
  }

  const isIndia = profile.location === 'india';
  const app = resolveGroceryApp(profile.location, appId);
  const apps = appsForLocation(profile.location);

  const handleSwap = (dayIdx, slot) => {
    const next = plan.map((d) => ({ ...d }));
    next[dayIdx][slot] = swapDish(profile, plan, dayIdx, slot, { history: getCookHistory() });
    onUpdatePlan(next);
  };

  const toggleDone = (key) => {
    const next = { ...done, [key]: !done[key] };
    setDone(next);
    saveGroceryDone(next);
  };

  const checkedItems = grocery.filter((g) => done[g.name]);
  const cartItems = checkedItems.length ? checkedItems : grocery;

  const setBrand = (name, brand) => {
    setBrandOverrides((b) => ({ ...b, [name]: brand }));
    saveBrandDefault(name, brand);
  };

  const searchTerm = (item) => {
    const brand = isIndia ? (brandOverrides[item.name] || defaultBrandFor(item.name)) : '';
    return brand && brand !== 'Local' ? `${brand} ${item.name}` : item.name;
  };

  // Browsers usually allow the first window.open per click and may block the rest —
  // that's why we cap at 10 and tell the user to allow pop-ups.
  const openAll = () => {
    const batch = cartItems.slice(0, MAX_TABS);
    let blocked = 0;
    batch.forEach((item) => {
      const w = window.open(app.search(searchTerm(item)), '_blank', 'noopener');
      if (!w) blocked += 1;
    });
    if (blocked) showToast(`Your browser blocked ${blocked} tab${blocked > 1 ? 's' : ''} — allow pop-ups for Sopa and try again.`, 4200);
    else if (cartItems.length > MAX_TABS) showToast(`Opened the first ${MAX_TABS}. Tick fewer items to open the rest.`, 3600);
  };

  const sendToWhatsApp = () => {
    const lines = cartItems.map((item) => `• ${item.name} — ${inferPack(item.name)}\n  ${app.search(searchTerm(item))}`);
    const text = `🛒 Sopa grocery list (${app.label})\n\n${lines.join('\n')}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const detailDay = detail ? plan[detail.dayIdx] : null;
  const detailDish = detailDay ? detailDay[detail.slot] : null;

  return (
    <div className="screen screen-with-cta">
      <h1 className="display">Your week is sorted</h1>
      <p className="subtitle">Bon appétit! 🎉</p>

      {weekly && (
        <div className="summary-card">
          <div className="summary-stat">
            <span className="summary-value">{weekly.kcal}</span>
            <span className="summary-label">Avg kcal / day</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-stat">
            <span className="summary-value">{weekly.protein}g</span>
            <span className="summary-label">Avg protein</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-stat">
            <span className="summary-value">{grocery.length}</span>
            <span className="summary-label">Groceries</span>
          </div>
        </div>
      )}

      {(insight || loadingInsight) && (
        <div className="insight">
          <div className="insight-label">Nutrition insight</div>
          {loadingInsight ? (
            <span><span className="spinner" />Reading your week…</span>
          ) : (
            <span>{insight}</span>
          )}
        </div>
      )}

      <div className="tab-pills" role="tablist">
        {SUBTABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={sub === t.id}
            className={`tab-pill ${sub === t.id ? 'active' : ''}`}
            onClick={() => setSub(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'plan' && plan.map((day, idx) => (
        <div key={DAYS[idx]} className="day-block">
          <div className="day-header">
            <h3 className="day-title">{DAYS[idx]}</h3>
            {day.fasting && <span className="badge badge-accent">Vrat</span>}
            {day.vegOnly && !day.fasting && <span className="badge badge-soft">Veg only</span>}
          </div>
          {SLOTS.map((slot) => (
            <MealCard
              key={slot}
              dish={day[slot]}
              dayLabel={DAYS[idx]}
              slot={slot}
              eatOut={!!day.eatOut?.[slot]}
              batch={slot === 'dinner' && day.batch}
              onOpen={() => setDetail({ dayIdx: idx, slot })}
              onSwap={() => handleSwap(idx, slot)}
            />
          ))}
        </div>
      ))}

      {sub === 'prep' && (
        <>
          {batchPlan?.text && (
            <div className="timeline-block timeline-block-accent">
              <div className="timeline-when">Sunday batch plan</div>
              <pre className="batch-plan-text">{batchPlan.text}</pre>
            </div>
          )}
          {timeline.map((b, i) => (
            <div key={i} className="timeline-block">
              <div className="timeline-when">{b.when}</div>
              <div className="timeline-title">{b.title}</div>
              <ul className="timeline-list">
                {b.items.map((it, j) => <li key={j}>{it}</li>)}
              </ul>
            </div>
          ))}
        </>
      )}

      {sub === 'grocery' && (
        <>
          <div className="card card-flush">
            {grocery.length === 0 ? (
              <div className="empty">No groceries — add some dishes first.</div>
            ) : (
              grocery.map((g) => {
                const isDone = !!done[g.name];
                return (
                  <div key={g.name} className="grocery-item" onClick={() => toggleDone(g.name)}>
                    <span className={`checkbox ${isDone ? 'checked' : ''}`}>{isDone ? '✓' : ''}</span>
                    <FoodImage name={g.name} w={64} h={64} rounded={8} style={{ width: 32, height: 32 }} />
                    <span className={`grocery-name ${isDone ? 'done' : ''}`} style={{ flex: 1 }}>
                      {g.name}
                      {g.count > 1 && <span className="grocery-count">×{g.count}</span>}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {grocery.length > 0 && (
            <button className="btn btn-secondary btn-block" onClick={() => setCartOpen(true)} style={{ marginTop: 8 }}>
              🛒 Shop {checkedItems.length ? `${checkedItems.length} ticked items` : 'this list'} on {app.label}
            </button>
          )}
        </>
      )}

      <div className="sticky-cta sticky-cta-nav">
        <button className="btn-cta" onClick={onRegenerate}>Regenerate plan</button>
      </div>

      {cartOpen && (
        <div className="sheet-backdrop" onClick={() => setCartOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 className="section-title">Your grocery cart</h2>
            <p className="subtitle" style={{ marginTop: -4 }}>
              {cartItems.length} item{cartItems.length === 1 ? '' : 's'}{checkedItems.length ? ' ticked' : ''} · pick a store
            </p>

            <div className="pill-wrap" style={{ marginBottom: 14 }}>
              {apps.map((a) => (
                <button key={a.id} className={`pill ${app.id === a.id ? 'active' : ''}`} onClick={() => setAppId(a.id)}>{a.label}</button>
              ))}
            </div>

            <div className="cart-list">
              {cartItems.map((item) => {
                const brands = isIndia ? brandsFor(item.name) : [];
                const selectedBrand = brandOverrides[item.name] || defaultBrandFor(item.name);
                return (
                  <div key={item.name} className="cart-row">
                    <FoodImage name={item.name} w={64} h={64} rounded={8} style={{ width: 32, height: 32 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="cart-row-name">{item.name} <span className="muted">· {inferPack(item.name)}</span></div>
                      {brands.length > 0 && (
                        <select
                          className="cart-brand-select"
                          value={selectedBrand}
                          onChange={(e) => setBrand(item.name, e.target.value)}
                          aria-label={`Brand for ${item.name}`}
                        >
                          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      )}
                    </div>
                    <a className="cart-search" href={app.search(searchTerm(item))} target="_blank" rel="noopener noreferrer">Search ↗</a>
                  </div>
                );
              })}
            </div>

            <button className="btn btn-primary btn-block" onClick={openAll} style={{ marginTop: 16 }}>
              Open all items at once{cartItems.length > MAX_TABS ? ` (first ${MAX_TABS})` : ''}
            </button>
            <button className="btn btn-secondary btn-block" onClick={sendToWhatsApp} style={{ marginTop: 8 }}>
              Send list to WhatsApp
            </button>
            <p className="grocery-note">
              True auto-cart needs each store's API — we're tracking integrations.
            </p>
            <button className="btn btn-ghost btn-block" onClick={() => setCartOpen(false)}>Close</button>
          </div>
        </div>
      )}

      {detailDish && (
        <RecipeDetail
          dish={detailDish}
          serves={profile.familySize || 1}
          batch={detail.slot === 'dinner' && detailDay.batch}
          onClose={() => setDetail(null)}
          onSwap={() => { handleSwap(detail.dayIdx, detail.slot); }}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
