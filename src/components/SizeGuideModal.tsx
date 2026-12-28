import React, { useState } from 'react';
import { X } from 'lucide-react';

interface SizeGuideModalProps {
  open: boolean;
  initialGender?: 'men' | 'women' | 'unisex';
  onClose: () => void;
}

const TOPS_DATA_INCHES = [
  ['XS', '36–37', '26.5', '17.5'],
  ['S', '38–39', '27.5', '18.5'],
  ['M', '40–41', '28.5', '19.5'],
  ['L', '42–43', '29.5', '20.5'],
  ['XL', '44–46', '30.5', '21.5'],
  ['XXL', '47–49', '31.5', '22.5'],
];

const BOTTOMS_DATA_INCHES = [
  ['26', '26–27', '36', '30.0'],
  ['28', '28–29', '38', '30.5'],
  ['30', '30–31', '40', '31.0'],
  ['32', '32–33', '42', '31.5'],
  ['34', '34–35', '44', '32.0'],
  ['36', '36–37', '46', '32.0'],
];

function toCm(val: string): string {
  return val.replace(/\d+(\.\d+)?/g, (m) => (Number(m) * 2.54).toFixed(1));
}

export const SizeGuideModal: React.FC<SizeGuideModalProps> = ({
  open,
  initialGender = 'men',
  onClose,
}) => {
  const [categoryTab, setCategoryTab] = useState<'tops' | 'bottoms'>('tops');
  const [unit, setUnit] = useState<'in' | 'cm'>('in');

  if (!open) return null;

  const rows = categoryTab === 'tops' ? TOPS_DATA_INCHES : BOTTOMS_DATA_INCHES;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white border border-[#E4E1DA] rounded-2xl max-w-lg w-full p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#111111]">
              DEVRAJ STYLE HUB Size Guide
            </h3>
            <p className="text-xs text-[#6B6760] capitalize">
              Standard Indian &amp; Western fit specifications ({initialGender} guide)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close size guide"
            className="p-1.5 rounded-lg border border-[#E4E1DA] hover:bg-[#EFECE6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
            <button
              type="button"
              onClick={() => setCategoryTab('tops')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                categoryTab === 'tops' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
              }`}
            >
              Tops, Hoodies &amp; Dresses
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('bottoms')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                categoryTab === 'bottoms' ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
              }`}
            >
              Jeans &amp; Trousers
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE6] rounded-lg">
            {(['in', 'cm'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={`px-2.5 py-1 text-xs font-medium rounded uppercase ${
                  unit === u ? 'bg-white text-[#111111] shadow-sm' : 'text-[#57534E]'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left tabular-nums">
            <thead>
              <tr className="border-b border-[#E4E1DA] text-[#6B6760]">
                <th className="py-2 pr-3">Size</th>
                <th className="py-2 pr-3">
                  {categoryTab === 'tops' ? `Chest (${unit})` : `Waist (${unit})`}
                </th>
                <th className="py-2 pr-3">
                  {categoryTab === 'tops' ? `Length (${unit})` : `Hip (${unit})`}
                </th>
                <th className="py-2">
                  {categoryTab === 'tops' ? `Shoulder (${unit})` : `Inseam (${unit})`}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE6]">
              {rows.map((row) => (
                <tr key={row[0]}>
                  <td className="py-2.5 pr-3 font-semibold text-[#111111]">{row[0]}</td>
                  <td className="py-2.5 pr-3">{unit === 'cm' ? toCm(row[1]) : row[1]}</td>
                  <td className="py-2.5 pr-3">{unit === 'cm' ? toCm(row[2]) : row[2]}</td>
                  <td className="py-2.5">{unit === 'cm' ? toCm(row[3]) : row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-[#6B6760] leading-relaxed">
          Oversized streetwear hoodies and boxy tees feature a relaxed drop-shoulder cut. Choose your regular size for an effortless drape, or size down one for a closer silhouette.
        </p>
      </div>
    </div>
  );
};
