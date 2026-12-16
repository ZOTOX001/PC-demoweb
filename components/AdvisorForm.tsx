import type { ReactNode } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CodeXml,
  Film,
  Gamepad2,
  GraduationCap,
  Layers,
  Box,
} from 'lucide-react';
import { Button, Input, Select } from './ui/primitives';
import { formatINR } from '@/lib/format';
import type { Preferences } from '@/lib/pcAdvisor';

const uses = [
  ['gaming', 'Gaming', Gamepad2, 'Valorant, GTA V, Minecraft'],
  ['editing', 'Video editing', Film, 'Premiere Pro, DaVinci Resolve'],
  ['coding', 'Coding', CodeXml, 'VS Code, Docker, Android Studio'],
  ['study', 'Study', GraduationCap, 'Online classes, browsing, presentations'],
  ['office', 'Office work', BriefcaseBusiness, 'Excel, video calls, accounting'],
  ['ai_ml', 'AI & 3D', Box, 'Blender, local AI models'],
  ['mixed', 'A bit of everything', Layers, 'Games, college projects, streaming'],
] as const;

export function AdvisorPhoto() {
  return (
    <div className="advisor-photo">
      <Image
        src="/photos/gaming-room.jpg"
        alt=""
        fill
        sizes="(max-width: 800px) 0px, 560px"
        priority
      />
    </div>
  );
}

type Props = {
  value: Preferences;
  onChange: (value: Preferences) => void;
  loading: boolean;
  configured: boolean;
  fee: number;
  heading: ReactNode;
  onSubmit: () => void;
};

export function AdvisorForm({ value, onChange, loading, configured, fee, heading, onSubmit }: Props) {
  const use = uses.find(([id]) => id === value.purpose) ?? uses[0];
  const valid =
    Number.isInteger(value.budgetINR) && value.budgetINR >= 25000 && value.budgetINR <= 500000;
  const change = (patch: Partial<Preferences>) => onChange({ ...value, ...patch });
  return (
    <form
      className="advisor-layout advisor-guided"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onSubmit();
      }}
    >
      {heading}
      <fieldset disabled={loading} className="advisor-questions">
        <fieldset>
          <legend>What will you use your PC for?</legend>
          <div className="advisor-uses">
            {uses.map(([id, label, Icon]) => (
              <label key={id}>
                <input
                  className="sr-only"
                  type="radio"
                  name="purpose"
                  value={id}
                  checked={value.purpose === id}
                  onChange={() => change({ purpose: id })}
                />
                <Icon aria-hidden />
                {label}
                {value.purpose === id && <Check aria-hidden />}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>How much would you like to spend?</legend>
          <p id="budget-help">Include assembly in your budget. You can enter an exact amount.</p>
          <div className="advisor-budgets">
            <label>
              <span>₹</span>
              <input
                type="number"
                aria-label="Budget in rupees"
                aria-describedby="budget-help budget-note"
                inputMode="numeric"
                min={25000}
                max={500000}
                required
                value={value.budgetINR || ''}
                onChange={(e) => change({ budgetINR: Number(e.target.value) })}
              />
            </label>
            {[50000, 85000, 120000, 150000, 200000].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === value.budgetINR}
                onClick={() => change({ budgetINR: n })}
              >
                {formatINR(n)}
              </button>
            ))}
          </div>
          <span id="budget-note" role="status">
            {!valid && 'Enter an amount from ₹25,000 to ₹5,00,000'}
          </span>
        </fieldset>
        <div className="advisor-extra">
          <label htmlFor="apps">
            Games or apps <small>Optional</small>
          </label>
          <Input
            id="apps"
            placeholder={'For example, ' + use[3]}
            value={value.softwareOrGames}
            maxLength={300}
            onChange={(e) => change({ softwareOrGames: e.target.value })}
          />
          <details>
            <summary>
              <ChevronDown />
              More preferences <small>Brand, size and extras</small>
            </summary>
            <div className="advisor-options">
              <label>
                Preferred brand
                <Select
                  value={value.preferredBrand}
                  onChange={(e) =>
                    change({ preferredBrand: e.target.value as Preferences['preferredBrand'] })
                  }
                >
                  <option value="any">No preference</option>
                  <option value="amd">AMD</option>
                  <option value="intel">Intel</option>
                  <option value="nvidia">NVIDIA</option>
                </Select>
              </label>
              <label>
                Case preference
                <Select
                  value={value.priority}
                  onChange={(e) => change({ priority: e.target.value as Preferences['priority'] })}
                >
                  <option value="upgradable">Room for upgrades</option>
                  <option value="compact">Smaller footprint</option>
                </Select>
              </label>
              <label>
                When do you need it?
                <Select
                  value={value.timeline}
                  onChange={(e) => change({ timeline: e.target.value })}
                >
                  <option>This week</option>
                  <option>This month</option>
                  <option>Just planning</option>
                </Select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={value.needsPeripherals}
                  onChange={(e) => change({ needsPeripherals: e.target.checked })}
                />{' '}
                I also need a monitor
              </label>
            </div>
          </details>
        </div>
      </fieldset>
      <aside className="advisor-summary advisor-brief">
        <AdvisorPhoto />
        <div>
          <h2>Your PC brief</h2>
          <dl>
            <div>
              <dt>Main use</dt>
              <dd>{use[1]}</dd>
            </div>
            {value.softwareOrGames.trim() && (
              <div>
                <dt>Games or apps</dt>
                <dd>{value.softwareOrGames}</dd>
              </div>
            )}
            {value.preferredBrand !== 'any' && (
              <div>
                <dt>Brand</dt>
                <dd>{value.preferredBrand.toUpperCase()}</dd>
              </div>
            )}
            {value.priority === 'compact' && (
              <div>
                <dt>Size</dt>
                <dd>Compact</dd>
              </div>
            )}
            <div>
              <dt>Budget</dt>
              <dd>{valid ? formatINR(value.budgetINR) : 'Set an amount'}</dd>
            </div>
          </dl>
          <p>
            Includes {formatINR(fee)} for assembly.{' '}
            {value.needsPeripherals
              ? 'Your monitor will be priced separately.'
              : 'Monitor and accessories cost extra.'}
          </p>
          <Button size="lg" disabled={!valid || loading} type="submit">
            {loading ? 'Checking parts…' : 'Find my PC'}
            <ArrowRight />
          </Button>
          <p className="advisor-source">
            {configured
              ? 'AI recommendations use the current catalogue.'
              : 'AI is offline. Local matches use catalogue estimates, budget and main use. Game and app performance isn’t verified.'}
          </p>
        </div>
      </aside>
    </form>
  );
}
