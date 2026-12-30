import React, { useMemo, useState } from 'react';
import { Search, Trash2, MessageCircle, Phone } from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import {
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  buildWhatsAppOrderUrl,
  formatBDT,
  formatCountBN,
  formatDateBN,
} from '../../utils/bengali';

interface OrdersManagerProps {
  orders: Order[];
  storeName: string;
  token: string;
  onRefresh: () => Promise<void>;
}

const STATUS_OPTIONS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const OrdersManager: React.FC<OrdersManagerProps> = ({
  orders,
  storeName,
  token,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q) {
        const hay = `${o.id} ${o.customerName} ${o.customerPhone} ${o.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, statusFilter, searchQuery]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'স্ট্যাটাস আপডেট করা যায়নি।');
        return;
      }
      setNotice(`অর্ডার ${orderId} এর স্ট্যাটাস "${ORDER_STATUS_META[nextStatus].label}" করা হয়েছে।`);
      await onRefresh();
    } catch {
      setError('সার্ভার ত্রুটি।');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (orderId: string) => {
    setError('');
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setError('অর্ডার ডিলিট করা যায়নি।');
        return;
      }
      setConfirmDeleteId(null);
      setNotice(`অর্ডার ${orderId} ডিলিট করা হয়েছে।`);
      await onRefresh();
    } catch {
      setError('সার্ভার ত্রুটি।');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">অর্ডার ব্যবস্থাপনা</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            মোট {formatCountBN(filtered.length)}টি অর্ডার দেখানো হচ্ছে
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="অর্ডার আইডি, নাম বা নম্বর..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-white border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
            statusFilter === 'all' ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          সব ({formatCountBN(orders.length)})
        </button>
        {STATUS_OPTIONS.map((st) => {
          const count = orders.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                statusFilter === st ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {ORDER_STATUS_META[st].label} ({formatCountBN(count)})
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          কোনো অর্ডার পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.Pending;
            const waMsg = `আসসালামু আলাইকুম ${order.customerName}, ${storeName} থেকে আপনার অর্ডার ${order.id} (${formatBDT(order.totalBDT)}) সম্পর্কে যোগাযোগ করছি।`;
            const waUrl = buildWhatsAppOrderUrl(order.customerPhone, waMsg);

            return (
              <div
                key={order.id}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-[#0F172A] text-base">{order.id}</span>
                      <span className={`px-2.5 py-0.5 rounded-md border text-xs font-medium ${meta.bgClass} ${meta.colorClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-slate-500">{formatDateBN(order.createdAt)}</span>
                    </div>
                    <p className="text-sm text-slate-700 font-medium">
                      {order.customerName} · <span className="font-mono">{order.customerPhone}</span> · {order.district}
                    </p>
                    <p className="text-xs text-slate-500">{order.address}</p>
                    {order.notes && <p className="text-xs text-slate-600 italic">নোট: {order.notes}</p>}
                  </div>

                  <div className="text-left sm:text-right shrink-0 tabular-nums">
                    <p className="text-xl font-bold text-[#0F172A]">{formatBDT(order.totalBDT)}</p>
                    <p className="text-xs text-slate-500">
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                      {order.paymentSenderRef ? ` (${order.paymentSenderRef})` : ''}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <ul className="divide-y divide-slate-100 text-sm tabular-nums">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="py-1.5 flex justify-between gap-3">
                      <span className="text-slate-700 truncate">
                        {item.name} × {formatCountBN(item.quantity)}
                      </span>
                      <span className="text-[#0F172A] font-medium shrink-0">
                        {formatBDT(item.unitPriceBDT * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Controls */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor={`st-${order.id}`} className="text-xs text-slate-500">
                      স্ট্যাটাস:
                    </label>
                    <select
                      id={`st-${order.id}`}
                      disabled={updatingId === order.id}
                      value={order.status}
                      onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        <span>হোয়াটসঅ্যাপ</span>
                      </a>
                    )}
                    <a
                      href={`tel:${order.customerPhone}`}
                      className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>কল</span>
                    </a>
                  </div>

                  <div className="flex items-center gap-2">
                    {confirmDeleteId === order.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDelete(order.id)}
                          className="px-3 py-1.5 rounded-md bg-rose-600 text-white text-xs font-medium"
                        >
                          নিশ্চিত ডিলিট
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                        >
                          বাতিল
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(order.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-rose-700 hover:bg-rose-50 text-xs font-medium"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ডিলিট</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
