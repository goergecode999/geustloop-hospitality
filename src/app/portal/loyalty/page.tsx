"use client";

import { useEffect, useState } from "react";
import { Award, Gift, CheckCircle2, Plus } from "lucide-react";
import { KpiCard, StatusBadge } from "@/components/ui";
import { formatDateTimeZA, formatZar } from "@/lib/format";

export default function PortalLoyaltyPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [programForm, setProgramForm] = useState<any>(null);
  const [issueGuestId, setIssueGuestId] = useState("");
  const [issueRewardId, setIssueRewardId] = useState("");
  const [newReward, setNewReward] = useState({
    name: "",
    description: "",
    rewardType: "RETURNING_DISCOUNT",
    pointsCost: "200",
    discountPct: "10",
    minStaysRequired: "2",
  });
  const [banner, setBanner] = useState("");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/loyalty");
    const json = await res.json();
    setData(json);
    setProgramForm(json.program);
    if (!issueGuestId && json.guests?.[0]) setIssueGuestId(json.guests[0].id);
    if (!issueRewardId && json.rewards?.[0]) setIssueRewardId(json.rewards[0].id);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveRules(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/loyalty", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: programForm.name,
        pointsPerZarSpent: Number(programForm.pointsPerZarSpent),
        pointsPerStay: Number(programForm.pointsPerStay),
        returningStayThreshold: Number(programForm.returningStayThreshold),
        referralBonusPoints: Number(programForm.referralBonusPoints),
        referralDiscountPct: Number(programForm.referralDiscountPct),
        corporateDiscountPct: Number(programForm.corporateDiscountPct),
      }),
    });
    if (res.ok) {
      setBanner("Loyalty programme rules saved.");
      await load();
    }
  }

  async function createReward(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_REWARD",
        name: newReward.name,
        description: newReward.description,
        rewardType: newReward.rewardType,
        pointsCost: Number(newReward.pointsCost),
        discountPct: newReward.discountPct ? Number(newReward.discountPct) : null,
        minStaysRequired: Number(newReward.minStaysRequired),
      }),
    });
    if (res.ok) {
      setBanner("New loyalty reward added to catalogue.");
      setNewReward({
        name: "",
        description: "",
        rewardType: "RETURNING_DISCOUNT",
        pointsCost: "200",
        discountPct: "10",
        minStaysRequired: "2",
      });
      await load();
    }
  }

  async function issueReward(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    const res = await fetch("/api/portal/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ISSUE_REWARD",
        guestId: issueGuestId,
        rewardId: issueRewardId,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner(json.error || "Could not issue reward");
      return;
    }
    setBanner(`Reward voucher ${json.transaction.voucherCode} issued successfully!`);
    await load();
  }

  async function updateRewardStatus(transactionId: string, action: "REDEEM_REWARD" | "EXPIRE_REWARD") {
    await fetch("/api/portal/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, transactionId }),
    });
    await load();
  }

  if (loading || !data || !programForm) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading loyalty programme...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Loyalty &amp; Guest Referral Programme
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Customise repeat-stay milestones, returning guest discounts, VIP benefits, corporate perks, and track issued, redeemed &amp; expired rewards.
        </p>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <KpiCard title="Issued Rewards" value={String(data.stats.issuedCount)} accent="terracotta" />
        <KpiCard title="Redeemed Rewards" value={String(data.stats.redeemedCount)} accent="green" />
        <KpiCard title="Expired Rewards" value={String(data.stats.expiredCount)} />
        <KpiCard
          title="3-Stay Milestone Qualified"
          value={`${data.stats.returningMilestoneQualified} guests`}
          subtitle={`${data.stats.totalPointsInCirculation.toLocaleString()} points in circulation`}
          accent="green"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Rules Editor */}
        <form onSubmit={saveRules} className="card-surface space-y-3.5 p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-winelands-700" />
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Programme Rules &amp; Thresholds
            </h2>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Club Name</label>
            <input
              value={programForm.name}
              onChange={(e) => setProgramForm({ ...programForm, name: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Points per ZAR Spent</label>
              <input
                type="number"
                step="0.01"
                value={programForm.pointsPerZarSpent}
                onChange={(e) =>
                  setProgramForm({ ...programForm, pointsPerZarSpent: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Bonus Points / Stay</label>
              <input
                type="number"
                value={programForm.pointsPerStay}
                onChange={(e) =>
                  setProgramForm({ ...programForm, pointsPerStay: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Returning Milestone (Stays)</label>
              <input
                type="number"
                value={programForm.returningStayThreshold}
                onChange={(e) =>
                  setProgramForm({ ...programForm, returningStayThreshold: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Referral Bonus Points</label>
              <input
                type="number"
                value={programForm.referralBonusPoints}
                onChange={(e) =>
                  setProgramForm({ ...programForm, referralBonusPoints: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Referral Discount (%)</label>
              <input
                type="number"
                value={programForm.referralDiscountPct}
                onChange={(e) =>
                  setProgramForm({ ...programForm, referralDiscountPct: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Corporate Discount (%)</label>
              <input
                type="number"
                value={programForm.corporateDiscountPct}
                onChange={(e) =>
                  setProgramForm({ ...programForm, corporateDiscountPct: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full py-2 text-xs">
            Save Loyalty Rules
          </button>
        </form>

        {/* Issue Reward + Add New Reward */}
        <div className="space-y-5 lg:col-span-7">
          <form onSubmit={issueReward} className="card-surface space-y-3 p-6">
            <div className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-terracotta-600" />
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Issue Loyalty Reward Voucher to Guest
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={issueGuestId}
                onChange={(e) => setIssueGuestId(e.target.value)}
                className="input-field text-xs"
              >
                {data.guests.map((g: any) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.totalStays} stays • {g.loyaltyPoints} pts)
                  </option>
                ))}
              </select>
              <select
                value={issueRewardId}
                onChange={(e) => setIssueRewardId(e.target.value)}
                className="input-field text-xs"
              >
                {data.rewards.map((r: any) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.pointsCost} pts • min {r.minStaysRequired} stays)
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-primary py-2 text-xs">
                Issue Voucher
              </button>
            </div>
          </form>

          <form onSubmit={createReward} className="card-surface space-y-3 p-6">
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Add Custom Loyalty Reward / Offer
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={newReward.name}
                onChange={(e) => setNewReward({ ...newReward, name: e.target.value })}
                placeholder="Reward name (e.g., Winter Stay 3 Pay 2)"
                className="input-field text-xs"
              />
              <select
                value={newReward.rewardType}
                onChange={(e) => setNewReward({ ...newReward, rewardType: e.target.value })}
                className="input-field text-xs"
              >
                <option value="RETURNING_DISCOUNT">Returning Guest Discount</option>
                <option value="VIP_BENEFIT">VIP Customer Benefit</option>
                <option value="REPEAT_STAY_REWARD">Repeat-Stay Reward</option>
                <option value="REFERRAL_REWARD">Referral Reward</option>
                <option value="CORPORATE_BENEFIT">Corporate Traveller Benefit</option>
                <option value="SEASONAL_OFFER">Seasonal Offer</option>
              </select>
            </div>
            <input
              required
              value={newReward.description}
              onChange={(e) => setNewReward({ ...newReward, description: e.target.value })}
              placeholder="Benefit description"
              className="input-field text-xs"
            />
            <div className="grid grid-cols-4 gap-2">
              <input
                type="number"
                value={newReward.pointsCost}
                onChange={(e) => setNewReward({ ...newReward, pointsCost: e.target.value })}
                placeholder="Points cost"
                className="input-field text-xs"
              />
              <input
                type="number"
                value={newReward.discountPct}
                onChange={(e) => setNewReward({ ...newReward, discountPct: e.target.value })}
                placeholder="Discount %"
                className="input-field text-xs"
              />
              <input
                type="number"
                value={newReward.minStaysRequired}
                onChange={(e) =>
                  setNewReward({ ...newReward, minStaysRequired: e.target.value })
                }
                placeholder="Min stays"
                className="input-field text-xs"
              />
              <button type="submit" className="btn-secondary py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Add Reward
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Issued / Redeemed / Expired Ledger */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Rewards &amp; Points Ledger ({data.transactions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-5 py-3">Guest</th>
                <th className="px-4 py-3">Description &amp; Voucher</th>
                <th className="px-4 py-3">Points</th>
                <th className="px-4 py-3">Reward Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.transactions.map((t: any) => (
                <tr key={t.id}>
                  <td className="px-5 py-3 font-semibold text-karoo-900">{t.guest.fullName}</td>
                  <td className="px-4 py-3 text-xs">
                    <p>{t.description}</p>
                    {t.voucherCode && (
                      <p className="font-mono text-[11px] font-semibold text-winelands-700">
                        Code: {t.voucherCode}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {t.points > 0 ? `+${t.points}` : t.points}
                  </td>
                  <td className="px-4 py-3">
                    {t.rewardStatus ? <StatusBadge status={t.rewardStatus} /> : "Points Credit"}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-400">
                    {formatDateTimeZA(t.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    {t.rewardStatus === "ISSUED" && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateRewardStatus(t.id, "REDEEM_REWARD")}
                          className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          Redeem
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRewardStatus(t.id, "EXPIRE_REWARD")}
                          className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600"
                        >
                          Expire
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
