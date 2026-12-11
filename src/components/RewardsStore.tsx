import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Film,
  Gamepad2,
  Gift,
  Star,
  TreePine,
  Utensils,
} from 'lucide-react';
import type { ChildProfile, RewardItem, RewardRedemption } from '../types';
import { ConfettiCanvas } from './ConfettiCanvas';

interface RewardsStoreProps {
  child: ChildProfile;
  rewards: RewardItem[];
  redemptions: RewardRedemption[];
  onRedeem: (rewardId: string) => void;
}

export function renderRewardIcon(iconKey: RewardItem['iconKey'], className = 'w-6 h-6') {
  switch (iconKey) {
    case 'dinner':
      return <Utensils className={className} />;
    case 'game':
      return <Gamepad2 className={className} />;
    case 'outing':
      return <TreePine className={className} />;
    case 'movie':
      return <Film className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    default:
      return <Star className={className} />;
  }
}

export const RewardsStore: React.FC<RewardsStoreProps> = ({
  child,
  rewards,
  redemptions,
  onRedeem,
}) => {
  const [confirmReward, setConfirmReward] = useState<RewardItem | null>(null);
  const [celebrate, setCelebrate] = useState(false);

  const activeRewards = rewards.filter((r) => r.active);
  const myRedemptions = redemptions.filter((r) => r.childId === child.id);

  const handleConfirm = () => {
    if (!confirmReward) return;
    onRedeem(confirmReward.id);
    setConfirmReward(null);
    setCelebrate(true);
    setTimeout(() => setCelebrate(false), 2600);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <ConfettiCanvas active={celebrate} />

      {/* Balance Header */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Gift className="w-7 h-7" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              متجر مكافآت العائلة
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              استبدل النجوم التي جمعتها بمجهودك بمكافآت حقيقية أضافها المربي!
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-5 py-3 flex items-center gap-3 shrink-0">
          <Star className="w-7 h-7 fill-amber-400 text-amber-500" />
          <div>
            <p className="text-xs font-bold text-amber-900">رصيدك الحالي</p>
            <p className="font-display text-2xl font-extrabold text-amber-700 tabular-nums">
              {child.stars} نجمة
            </p>
          </div>
        </div>
      </section>

      {/* Rewards Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {activeRewards.map((reward) => {
          const canAfford = child.stars >= reward.costStars;
          const missing = Math.max(0, reward.costStars - child.stars);
          const pct = Math.min(100, Math.round((child.stars / Math.max(1, reward.costStars)) * 100));

          return (
            <div
              key={reward.id}
              className="rounded-3xl bg-white border border-slate-200 p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                    {renderRewardIcon(reward.iconKey)}
                  </div>
                  <div className="inline-flex items-center gap-1.5 font-display font-extrabold text-lg text-amber-700 tabular-nums">
                    <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                    <span>{reward.costStars}</span>
                  </div>
                </div>

                <h2 className="font-display text-xl font-bold text-slate-900">
                  {reward.title}
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {reward.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100">
                {!canAfford && (
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 tabular-nums">
                      <span>تحتاج إلى {missing} نجمة إضافية</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => setConfirmReward(reward)}
                  className={`w-full min-h-[48px] rounded-xl font-bold text-sm sm:text-base transition-colors cursor-pointer ${
                    canAfford
                      ? 'bg-sky-600 text-white hover:bg-sky-700'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canAfford ? 'اطلب هذه المكافأة الآن' : 'اجمع المزيد من النجوم بالمراجعة'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Child's Redemptions History */}
      {myRedemptions.length > 0 && (
        <section className="rounded-3xl bg-white border border-slate-200 p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
            مكافآتي التي ربحتها ({myRedemptions.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {myRedemptions.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-bold text-slate-900">{item.rewardTitle}</p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {item.costStars} نجمة · {new Date(item.redeemedAt).toLocaleDateString('ar')}
                  </p>
                </div>
                {item.fulfilled ? (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    تم التسليم
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700">
                    <Clock className="w-4 h-4" />
                    بانتظار المربي
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Confirmation Modal */}
      {confirmReward && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl">
            <h3 className="font-display text-xl font-bold text-slate-900">
              تأكيد طلب المكافأة
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              هل تريد استبدال{' '}
              <strong className="text-amber-700 tabular-nums">{confirmReward.costStars} نجمة</strong>{' '}
              للحصول على <strong>«{confirmReward.title}»</strong>؟ سيظهر طلبك فوراً في لوحة المربي.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 min-h-[48px] rounded-xl bg-sky-600 text-white font-bold text-sm hover:bg-sky-700 transition-colors cursor-pointer"
              >
                نعم، أريد المكافأة!
              </button>
              <button
                type="button"
                onClick={() => setConfirmReward(null)}
                className="min-h-[48px] px-5 rounded-xl border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors cursor-pointer"
              >
                تراجع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
