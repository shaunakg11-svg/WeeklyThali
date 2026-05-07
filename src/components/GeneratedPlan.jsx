import React, { useState, useMemo } from 'react';
import {
  DAYS, SLOTS,
  swapDish,
  buildPrepTimeline,
  buildGroceryList,
  groceryAppHome,
  dayTotals,
  weeklyAverage,
} from '../utils/planner';
import { GROCERY_APPS } from '../utils/profile';
import { getGroceryDone, saveGroceryDone } from '../utils/storage';

const SUBTABS = [
  { id: 'plan', label: 'Plan' },
  { id: 'prep', label: 'Prep' },
  { id: 'grocery', label: 'Grocery' },
];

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

export default function GeneratedPlan({
  profile, plan, insight, loadingInsight, onUpdatePlan, onGoHome,
}) {
  const [sub, setSub] = useState('plan');
  const [done, setDone] = useState(getGroceryDone());
  const [cartOpen, setCartOpen] = useState(false);
  const [brandOverrides, setBrandOverrides] = useState({});
  const [toast, setToast] = useState('');

  const grocery = useMemo(() => (plan ? buildGroceryList(plan) : []), [plan]);
  const timeline = useMemo(() => (plan ? buildPrepTimeline(plan) : []), [plan]);
  const weekly = useMemo(() => (plan ? weeklyAverage(plan) : null), [plan]);

  if (!plan) {
    return (
      <div className="screen">
        <h1 className="screen-title">Your Plan</h1>
        <div className="empty">
          <div className="empty-emoji">◯</div>
          <div style={{ marginBottom: 16 }}>No plan yet — generate one from Home.</div>
          <button className="btn btn-primary" onClick={onGoHome}>Go to Home</button>
        </div>
      </div>
    );
  }

  const handleSwap = (dayIdx, slot) => {
    const next = plan.map((d) => ({ ...d }));
    const replacement = swapDish(profile, plan, dayIdx, slot);
    next[dayIdx][slot] = replacement;
    onUpdatePlan(next);
  };

  const toggleDone = (key) => {
    const next = { ...done, [key]: !done[key] };
    setDone(next);
    saveGroceryDone(next);
  };

  const groceryAppLabel =
    GROCERY_APPS.find((g) => g.id === profile.groceryApp)?.label || 'Blinkit';

  const checkedItems = grocery.filter((g) => done[g.name]);

  const openCart = () => {
    if (!checkedItems.length) {
      setToast('Tick at least one item first.');
      setTimeout(() => setToast(''), 2200);
      return;
    }
    // Initialize brand overrides for any new items.
    setBrandOverrides((current) => {
      const next = { ...current };
      checkedItems.forEach((item) => {
        if (!next[item.name]) next[item.name] = defaultBrandFor(item.name);
      });
      return next;
    });
    setCartOpen(true);
  };

  const setBrand = (name, brand) => {
    setBrandOverrides((b) => ({ ...b, [name]: brand }));
  };

  const buildCartSummary = () =>
    checkedItems
      .map((item) => {
        const brand = brandOverrides[item.name] || defaultBrandFor(item.name) || '';
        const pack = inferPack(item.name);
        const brandPart = brand ? ` (${brand})` : '';
        return `• ${item.name} — ${pack}${brandPart}`;
      })
      .join('\n');

  const openInApp = async () => {
    const summary = `Weekly grocery list for ${groceryAppLabel}:\n\n${buildCartSummary()}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
        setToast('Items copied! Paste in ' + groceryAppLabel + ' search or check each one');
      } else {
        setToast('Copy not supported — list is shown above.');
      }
    } catch {
      setToast('Could not copy automatically. Long-press the list to copy.');
    }
    window.open(groceryAppHome(profile.groceryApp), '_blank', 'noopener');
    setTimeout(() => setToast(''), 3500);
  };

  return (
    <div className="screen">
      <h1 className="screen-title">Your Plan</h1>
      <p className="screen-sub">7 days of meals, prep tips, and a one-tap grocery list.</p>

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
            <span className="summary-value">{plan.length}</span>
            <span className="summary-label">Days planned</span>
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

      <div className="tabs">
        {SUBTABS.map((t) => (
          <button
            key={t.id}
            className={`tab ${sub === t.id ? 'active' : ''}`}
            onClick={() => setSub(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'plan' && (
        <>
          {plan.map((day, idx) => {
            const totals = dayTotals(day);
            return (
              <div key={DAYS[idx]} className="day-block">
                <div className="day-header">
                  <h3>{DAYS[idx]}</h3>
                  {day.fasting && <span className="tag-fasting">Vrat</span>}
                  {day.vegOnly && !day.fasting && <span className="tag-fasting">Veg only</span>}
                </div>
                {SLOTS.map((slot) => {
                  const dish = day[slot];
                  return (
                    <div key={slot} className="meal">
                      <div className="meal-info">
                        <div className="meal-slot">{slot}</div>
                        <div className="meal-name">{dish?.name || '— no dish available —'}</div>
                        {dish && (
                          <div className="meal-macros">
                            {dish.kcal} kcal · {dish.protein}g protein
                          </div>
                        )}
                      </div>
                      {dish && (
                        <button className="swap-btn" onClick={() => handleSwap(idx, slot)}>
                          Swap
                        </button>
                      )}
                    </div>
                  );
                })}
                <div className="day-totals">
                  Total · {totals.kcal} kcal · {totals.protein}g protein
                </div>
              </div>
            );
          })}
        </>
      )}

      {sub === 'prep' && (
        <>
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
          <div className="card">
            {grocery.length === 0 ? (
              <div className="empty">No groceries — add some dishes first.</div>
            ) : (
              grocery.map((g) => {
                const isDone = !!done[g.name];
                return (
                  <div key={g.name} className="grocery-item" onClick={() => toggleDone(g.name)}>
                    <span className={`checkbox ${isDone ? 'checked' : ''}`}>
                      {isDone ? '✓' : ''}
                    </span>
                    <span className={`grocery-name ${isDone ? 'done' : ''}`} style={{ flex: 1 }}>
                      {g.name}
                      {g.count > 1 && (
                        <span style={{ color: 'var(--muted)', fontWeight: 400, marginLeft: 6 }}>
                          ×{g.count}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {grocery.length > 0 && (
            <>
              <button className="btn btn-primary btn-block" onClick={openCart} style={{ marginTop: 8 }}>
                Add to {groceryAppLabel} cart
              </button>
              <p className="grocery-note">
                Note: We can't auto-fill carts yet. Items copied to clipboard for quick search.
              </p>
            </>
          )}
        </>
      )}

      {cartOpen && (
        <div className="sheet-backdrop" onClick={() => setCartOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Building your cart…</h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: -4, marginBottom: 14 }}>
              {checkedItems.length} item{checkedItems.length === 1 ? '' : 's'} matched to bestsellers.
            </p>

            <div className="cart-list">
              {checkedItems.map((item) => {
                const brands = brandsFor(item.name);
                const pack = inferPack(item.name);
                const selectedBrand = brandOverrides[item.name] || defaultBrandFor(item.name);
                return (
                  <div key={item.name} className="cart-row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="cart-row-name">
                        <span className="cart-check">✓ Added:</span> {item.name} {pack} <span className="cart-bestseller">(bestseller)</span>
                      </div>
                      {brands.length > 0 && (
                        <div className="cart-brand-row">
                          <label className="cart-brand-label">Replace brand</label>
                          <select
                            className="cart-brand-select"
                            value={selectedBrand}
                            onChange={(e) => setBrand(item.name, e.target.value)}
                          >
                            {brands.map((b) => (
                              <option key={b} value={b}>{b}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="row" style={{ marginTop: 18 }}>
              <button type="button" className="btn btn-ghost btn-block" onClick={() => setCartOpen(false)}>
                Close
              </button>
              <button type="button" className="btn btn-primary btn-block" onClick={openInApp}>
                Open in {groceryAppLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast">{toast}</div>
      )}
    </div>
  );
}
