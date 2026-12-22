"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowRightLeft, CheckCheck, ChevronDown, Eye, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import MarkCollectedButton from "@/components/mark-collected-button";
import PaymentBadge from "@/components/payment-badge";
import StatusPill from "@/components/StatusPill";
import TransitionButtons from "@/components/TransitionButtons";
import { buttonCls } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { STATUS_FLOW, type OrderStatus } from "@/lib/data/schemas";
import type { OrderBoardRow, OrderDetail } from "@/lib/data/types";
import { formatDateTime } from "@/lib/dates";
import { localizedError } from "@/lib/error-messages";
import { formatCount, formatMoneyEGP } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { buildConfirmationMessage, buildWhatsAppLink } from "@/lib/notifier";
import { cn } from "@/lib/utils";

const ORDER_STATUSES: OrderStatus[] = [
  "new",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
];

const VIEW_KEY = "talab-orders-view";
const SAVED_KEY = "talab-saved-filters";

export interface OrdersBoardLabels {
  viewKanban: string;
  viewTable: string;
  viewBoardAria: string;
  total: string;
  customerColumn: string;
  statusColumn: string;
  whatsappConfirm: string;
  moveTo: string;
  selectOrder: string;
  bulkSelected: string;
  bulkMove: string;
  markPaid: string;
  markUnpaid: string;
  clearSelection: string;
  saveFilter: string;
  deleteFilter: string;
  orderDetails: string;
  markCollected: string;
  markedPaid: string;
  paymentPaid: string;
  paymentUnpaid: string;
  paymentCodDue: string;
  undo: string;
  paidAt: string;
  deliveryDate: string;
  dragHint: string;
  bulkDone: string;
  bulkPartial: string;
  unnamedCustomer: string;
  unnamed: string;
  connectionError: string;
  opensInNewTab: string;
  viewCustomer: string;
  viewCapture: string;
  itemsHeading: string;
  noItems: string;
  eventsHeading: string;
  noEvents: string;
  statusFlowArrow: string;
  subtotal: string;
  deliveryFeeLabel: string;
  notes: string;
  payment: string;
  address: string;
  phone: string;
  undoneMove: string;
  undoMoveLabel: string;
  savedFilters: string;
}

interface SavedFilter {
  id: string;
  label: string;
  qs: string;
}

const STATUS_DOT: Record<OrderStatus, string> = {
  new: "bg-status-new",
  preparing: "bg-status-preparing",
  shipped: "bg-status-shipped",
  delivered: "bg-status-delivered",
  cancelled: "bg-status-cancelled",
};

function STATUS_RAIL(status: OrderStatus): string {
  return {
    new: "border-s-status-new",
    preparing: "border-s-status-preparing",
    shipped: "border-s-status-shipped",
    delivered: "border-s-status-delivered",
    cancelled: "border-s-status-cancelled",
  }[status];
}

export default function OrdersBoard({
  orders: initialOrders,
  locale,
  statusLabels,
  labels,
  drawerOrder,
}: {
  orders: OrderBoardRow[];
  locale: Locale;
  statusLabels: Record<OrderStatus, string>;
  labels: OrdersBoardLabels;
  drawerOrder: OrderDetail | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState(initialOrders);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [prevInitial, setPrevInitial] = useState(initialOrders);
  if (prevInitial !== initialOrders) {
    setPrevInitial(initialOrders);
    setOrders(initialOrders);
    setSelected(new Set());
  }
  const [view, setView] = useState<"kanban" | "table">("kanban");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(VIEW_KEY);
    } catch {
      stored = null;
    }
    if (stored === "table" || stored === "kanban") {
      // Hydrating a persisted preference from localStorage after mount.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setView(stored);
    }
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) setSavedFilters(JSON.parse(raw) as SavedFilter[]);
    } catch {
      // ignore corrupt storage
    }
  }, []);

  function changeView(next: "kanban" | "table") {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // session-only view preference
    }
  }

  function openOrder(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("order", id);
    router.push(`/orders?${params.toString()}`, { scroll: false });
  }

  function closeDrawer() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("order");
    const qs = params.toString();
    router.push(qs ? `/orders?${qs}` : "/orders", { scroll: false });
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function moveOrder(order: OrderBoardRow, to: OrderStatus, opts?: { force?: boolean; silent?: boolean }) {
    const from = order.status;
    if (from === to) return true;
    if (!opts?.force && !STATUS_FLOW[from]?.includes(to)) {
      if (!opts?.silent) toast.error(labels.connectionError);
      return false;
    }
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: to } : o)));
    try {
      const res = await fetch(`/api/orders/${order.id}/transition`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to, force: opts?.force ?? false }),
      });
      if (!res.ok) {
        setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: from } : o)));
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(localizedError(data.error, res.status, locale));
        return false;
      }
      if (!opts?.silent) {
        toast.success(`${labels.moveTo} ${statusLabels[to]}`, {
          duration: 10000,
          action: {
            label: labels.undoMoveLabel,
            onClick: () => {
              void moveOrder({ ...order, status: to }, from, { force: true, silent: true }).then(
                (ok) => {
                  if (ok) toast.success(labels.undoneMove);
                },
              );
            },
          },
        });
      }
      return true;
    } catch {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: from } : o)));
      toast.error(labels.connectionError);
      return false;
    }
  }

  async function bulkAction(body: { to?: OrderStatus; payment_status?: "paid" | "unpaid" }) {
    const ids = [...selected];
    if (ids.length === 0) return;
    try {
      const res = await fetch("/api/orders/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids, ...body }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: string[];
        failed?: Array<{ id: string }>;
      };
      if (!res.ok) {
        toast.error(localizedError(data.failed ? undefined : undefined, res.status, locale));
        return;
      }
      const okIds = new Set(data.ok ?? []);
      if (body.to) {
        setOrders((prev) =>
          prev.map((o) => (okIds.has(o.id) ? { ...o, status: body.to as OrderStatus } : o)),
        );
      } else if (body.payment_status) {
        setOrders((prev) =>
          prev.map((o) =>
            okIds.has(o.id)
              ? {
                  ...o,
                  payment_status: body.payment_status as "paid" | "unpaid",
                  paid_at: body.payment_status === "paid" ? new Date().toISOString() : null,
                }
              : o,
          ),
        );
      }
      setSelected(new Set());
      if ((data.failed ?? []).length > 0) toast.warning(labels.bulkPartial);
      else toast.success(labels.bulkDone);
      router.refresh();
    } catch {
      toast.error(labels.connectionError);
    }
  }

  function saveCurrentFilter() {
    const qs = new URLSearchParams(searchParams.toString());
    qs.delete("order");
    const labelParts: string[] = [];
    if (qs.get("status")) labelParts.push(statusLabels[qs.get("status") as OrderStatus] ?? qs.get("status"));
    if (qs.get("payment")) labelParts.push(qs.get("payment") as string);
    if (qs.get("date")) labelParts.push(qs.get("date") as string);
    if (qs.get("q")) labelParts.push(qs.get("q") as string);
    const entry: SavedFilter = {
      id: `${Date.now()}`,
      label: labelParts.join(" · ") || labels.viewTable,
      qs: qs.toString(),
    };
    setSavedFilters((prev) => {
      const next = [...prev.filter((f) => f.qs !== entry.qs), entry].slice(-8);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function deleteSavedFilter(id: string) {
    setSavedFilters((prev) => {
      const next = prev.filter((f) => f.id !== id);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  );

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const orderId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    if (!overId || !ORDER_STATUSES.includes(overId as OrderStatus)) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    void moveOrder(order, overId as OrderStatus);
  }

  const activeOrder = activeId ? orders.find((o) => o.id === activeId) : null;

  const cardsByStatus = useMemo(() => {
    const map = new Map<OrderStatus, OrderBoardRow[]>();
    for (const s of ORDER_STATUSES) map.set(s, []);
    for (const o of orders) map.get(o.status)?.push(o);
    return map;
  }, [orders]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          ariaLabel={labels.viewBoardAria}
          value={view}
          onChange={changeView}
          className="w-auto"
          options={[
            { value: "kanban", label: labels.viewKanban },
            { value: "table", label: labels.viewTable },
          ]}
        />
        <button
          type="button"
          onClick={saveCurrentFilter}
          className={buttonCls({ variant: "secondary", size: "sm" })}
        >
          {labels.saveFilter}
        </button>
        <p className="w-full text-xs text-muted-foreground sm:w-auto">{labels.dragHint}</p>
      </div>

      {savedFilters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-muted-foreground">{labels.savedFilters}:</span>
          {savedFilters.map((f) => (
            <span
              key={f.id}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card ps-3 pe-1 py-1 text-sm"
            >
              <button
                type="button"
                className="min-h-6 cursor-pointer font-medium hover:text-accent"
                onClick={() => router.push(f.qs ? `/orders?${f.qs}` : "/orders")}
              >
                {f.label}
              </button>
              <button
                type="button"
                aria-label={`${labels.deleteFilter}: ${f.label}`}
                onClick={() => deleteSavedFilter(f.id)}
                className="grid size-6 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-danger"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {selected.size > 0 && (
        <div className="sticky bottom-[calc(8.5rem+env(safe-area-inset-bottom))] z-30 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-lift lg:bottom-4">
          <span className="font-bold tabular-nums">
            {labels.bulkSelected} {formatCount(selected.size, locale)}
          </span>
          <DropdownMenu dir={locale === "ar" ? "rtl" : "ltr"}>
            <DropdownMenuTrigger asChild>
              <button type="button" className={buttonCls({ variant: "secondary", size: "sm" })}>
                {labels.bulkMove}
                <ChevronDown className="size-4" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {ORDER_STATUSES.map((s) => (
                <DropdownMenuItem key={s} onSelect={() => void bulkAction({ to: s })}>
                  <ArrowRightLeft className="size-4" aria-hidden="true" />
                  {statusLabels[s]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            onClick={() => void bulkAction({ payment_status: "paid" })}
            className={buttonCls({ variant: "whatsapp", size: "sm" })}
          >
            <CheckCheck className="size-4" aria-hidden="true" />
            {labels.markPaid}
          </button>
          <button
            type="button"
            onClick={() => void bulkAction({ payment_status: "unpaid" })}
            className={buttonCls({ variant: "secondary", size: "sm" })}
          >
            {labels.markUnpaid}
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className={buttonCls({ variant: "ghost", size: "sm" })}
          >
            {labels.clearSelection}
          </button>
        </div>
      )}

      {view === "kanban" ? (
        <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          <div className="flex gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
            {ORDER_STATUSES.map((status) => (
              <KanbanColumn
                key={status}
                status={status}
                label={statusLabels[status]}
                orders={cardsByStatus.get(status) ?? []}
                locale={locale}
                labels={labels}
                statusLabels={statusLabels}
                selected={selected}
                onToggle={(id, checked) => toggleSelected(id, checked)}
                onOpen={openOrder}
                onMove={(order, to) => void moveOrder(order, to)}
              />
            ))}
          </div>
          <DragOverlay>
            {activeOrder ? (
              <OrderCardBody
                order={activeOrder}
                locale={locale}
                labels={labels}
                statusLabels={statusLabels}
                overlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <OrdersTable
          orders={orders}
          locale={locale}
          statusLabels={statusLabels}
          labels={labels}
          selected={selected}
          onToggle={(id, checked) => toggleSelected(id, checked)}
          onOpen={openOrder}
          onMove={(order, to) => void moveOrder(order, to)}
        />
      )}

      <Sheet
        open={drawerOrder !== null}
        onOpenChange={(open) => {
          if (!open) closeDrawer();
        }}
      >
        <SheetContent side="end" className="p-0">
          {drawerOrder && (
            <OrderDrawerContent
              order={drawerOrder}
              locale={locale}
              statusLabels={statusLabels}
              labels={labels}
              onClose={closeDrawer}
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function KanbanColumn({
  status,
  label,
  orders,
  locale,
  labels,
  statusLabels,
  selected,
  onToggle,
  onOpen,
  onMove,
}: {
  status: OrderStatus;
  label: string;
  orders: OrderBoardRow[];
  locale: Locale;
  labels: OrdersBoardLabels;
  statusLabels: Record<OrderStatus, string>;
  selected: Set<string>;
  onToggle: (id: string, checked: boolean) => void;
  onOpen: (id: string) => void;
  onMove: (order: OrderBoardRow, to: OrderStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`col-${status}`}
      className={cn(
        "flex min-h-40 w-72 shrink-0 flex-col gap-2 rounded-2xl border border-border bg-muted/40 p-2.5 transition-colors duration-150 lg:w-auto",
        isOver && "border-accent bg-accent-soft/60",
      )}
    >
      <h2 id={`col-${status}`} className="flex items-center gap-2 px-1 pt-1 text-sm font-bold">
        <span aria-hidden="true" className={cn("size-2.5 rounded-full", STATUS_DOT[status])} />
        {label}
        <span className="ms-auto tabular-nums text-xs text-muted-foreground">
          {formatCount(orders.length, locale)}
        </span>
      </h2>
      {orders.map((order) => (
        <DraggableOrderCard
          key={order.id}
          order={order}
          locale={locale}
          labels={labels}
          statusLabels={statusLabels}
          checked={selected.has(order.id)}
          onToggle={onToggle}
          onOpen={onOpen}
          onMove={onMove}
        />
      ))}
    </section>
  );
}

function DraggableOrderCard(props: {
  order: OrderBoardRow;
  locale: Locale;
  labels: OrdersBoardLabels;
  statusLabels: Record<OrderStatus, string>;
  checked: boolean;
  onToggle: (id: string, checked: boolean) => void;
  onOpen: (id: string) => void;
  onMove: (order: OrderBoardRow, to: OrderStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: props.order.id,
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;
  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && "opacity-40")}>
      <OrderCardBody {...props} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  );
}

function OrderCardBody({
  order,
  locale,
  labels,
  statusLabels,
  checked,
  onToggle,
  onOpen,
  onMove,
  dragHandleProps,
  overlay,
}: {
  order: OrderBoardRow;
  locale: Locale;
  labels: OrdersBoardLabels;
  statusLabels: Record<OrderStatus, string>;
  checked?: boolean;
  onToggle?: (id: string, checked: boolean) => void;
  onOpen?: (id: string) => void;
  onMove?: (order: OrderBoardRow, to: OrderStatus) => void;
  dragHandleProps?: React.ButtonHTMLAttributes<HTMLButtonElement>;
  overlay?: boolean;
}) {
  const waLink = order.customer?.phone_e164
    ? buildWhatsAppLink(
        order.customer.phone_e164,
        buildConfirmationMessage({
          customerName: order.customer.name,
          items: order.items,
          total: order.total,
          address: order.customer.default_address,
        }),
      )
    : null;
  const name = order.customer?.name ?? labels.unnamedCustomer;
  return (
    <article
      className={cn(
        "rounded-xl border border-border border-s-4 bg-card p-3 shadow-sm",
        STATUS_RAIL(order.status),
        overlay && "shadow-lift",
      )}
    >
      <div className="flex items-start gap-2">
        {!overlay && onToggle && (
          <Checkbox
            checked={checked ?? false}
            onCheckedChange={(v) => onToggle(order.id, v === true)}
            aria-label={`${labels.selectOrder}: ${name}`}
            className="mt-1.5"
          />
        )}
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpen?.(order.id)}
            {...dragHandleProps}
            className={cn(
              "flex min-h-11 min-w-0 cursor-grab items-center text-start font-bold leading-6 hover:underline hover:underline-offset-4 active:cursor-grabbing",
              overlay && "cursor-grabbing",
            )}
            aria-label={`${labels.orderDetails}: ${name} — ${statusLabels[order.status]}`}
          >
            <span className="block truncate">{name}</span>
          </button>
          <p className="text-xs tabular-nums text-muted-foreground">
            {formatDateTime(order.created_at, locale)}
            {order.delivery_date ? ` · ${labels.deliveryDate} ${order.delivery_date}` : ""}
          </p>
        </div>
        {!overlay && onMove && (
          <MoveMenu order={order} locale={locale} labels={labels} statusLabels={statusLabels} onMove={onMove} />
        )}
      </div>
      {order.items.length > 0 && (
        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
          {order.items
            .map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} ×${formatCount(i.quantity, locale)}`)
            .join(locale === "ar" ? "، " : ", ")}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="font-bold tabular-nums">{formatMoneyEGP(order.total, locale)}</span>
        <PaymentBadge
          status={order.payment_status}
          paidLabel={labels.paymentPaid}
          unpaidLabel={
            order.payment_method === "cod" ? labels.paymentCodDue : labels.paymentUnpaid
          }
        />
      </div>
      {waLink && (
        <a
          href={waLink}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={cn(buttonCls({ variant: "whatsapp", size: "sm" }), "mt-2.5 w-full")}
        >
          {labels.whatsappConfirm}
          <span className="sr-only"> ({labels.opensInNewTab})</span>
        </a>
      )}
    </article>
  );
}

function MoveMenu({
  order,
  locale,
  labels,
  statusLabels,
  onMove,
}: {
  order: OrderBoardRow;
  locale: Locale;
  labels: OrdersBoardLabels;
  statusLabels: Record<OrderStatus, string>;
  onMove: (order: OrderBoardRow, to: OrderStatus) => void;
}) {
  const allowed = STATUS_FLOW[order.status] ?? [];
  if (allowed.length === 0) return null;
  return (
    <DropdownMenu dir={locale === "ar" ? "rtl" : "ltr"}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`${labels.moveTo}: ${order.customer?.name ?? labels.unnamedCustomer}`}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowRightLeft className="size-4.5" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {allowed.map((to) => (
          <DropdownMenuItem key={to} onSelect={() => onMove(order, to)}>
            {labels.moveTo} {statusLabels[to]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function OrdersTable({
  orders,
  locale,
  statusLabels,
  labels,
  selected,
  onToggle,
  onOpen,
  onMove,
}: {
  orders: OrderBoardRow[];
  locale: Locale;
  statusLabels: Record<OrderStatus, string>;
  labels: OrdersBoardLabels;
  selected: Set<string>;
  onToggle: (id: string, checked: boolean) => void;
  onOpen: (id: string) => void;
  onMove: (order: OrderBoardRow, to: OrderStatus) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  // TanStack Virtual returns unmemoizable fns by design; React Compiler skips this hook.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: orders.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 60,
    overscan: 10,
  });
  const rows = virtualizer.getVirtualItems();

  return (
    <div
      role="table"
      aria-label={labels.viewTable}
      aria-rowcount={orders.length + 1}
      aria-colcount={7}
      className="overflow-hidden rounded-2xl border border-border bg-card"
    >
      <div
        role="row"
        aria-rowindex={1}
        className="hidden grid-cols-[2.75rem_1.4fr_1fr_1.6fr_0.9fr_0.9fr_2.5rem] items-center gap-3 border-b border-border bg-muted/60 px-3 py-2 text-xs font-bold text-muted-foreground md:grid"
      >
        <span role="columnheader" aria-colindex={1} aria-label={labels.selectOrder} />
        <span role="columnheader" aria-colindex={2}>
          {labels.customerColumn}
        </span>
        <span role="columnheader" aria-colindex={3}>
          {labels.statusColumn}
        </span>
        <span role="columnheader" aria-colindex={4}>
          {labels.itemsHeading}
        </span>
        <span role="columnheader" aria-colindex={5}>
          {labels.total}
        </span>
        <span role="columnheader" aria-colindex={6}>
          {labels.payment}
        </span>
        <span role="columnheader" aria-colindex={7} aria-label={labels.orderDetails} />
      </div>
      <div ref={scrollRef} role="rowgroup" className="h-[min(70vh,36rem)] overflow-auto">
        <div
          style={{ height: `${virtualizer.getTotalSize()}px` }}
          role="presentation"
          className="relative w-full"
        >
          {rows.map((virtualRow) => {
            const order = orders[virtualRow.index];
            if (!order) return null;
            const waLink = order.customer?.phone_e164
              ? buildWhatsAppLink(
                  order.customer.phone_e164,
                  buildConfirmationMessage({
                    customerName: order.customer.name,
                    items: order.items,
                    total: order.total,
                    address: order.customer.default_address,
                  }),
                )
              : null;
            return (
              <div
                key={order.id}
                role="row"
                aria-rowindex={virtualRow.index + 2}
                style={{
                  position: "absolute",
                  top: 0,
                  insetInlineStart: 0,
                  width: "100%",
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className={cn(
                  "grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 border-b border-border px-3 md:grid-cols-[2.75rem_1.4fr_1fr_1.6fr_0.9fr_0.9fr_2.5rem]",
                  STATUS_RAIL(order.status),
                  "border-s-4",
                )}
              >
                <span role="cell" aria-colindex={1} className="flex items-center">
                  <Checkbox
                    checked={selected.has(order.id)}
                    onCheckedChange={(v) => onToggle(order.id, v === true)}
                    aria-label={`${labels.selectOrder}: ${order.customer?.name ?? labels.unnamedCustomer}`}
                  />
                </span>
                <span role="cell" aria-colindex={2} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpen(order.id)}
                    className="w-full min-w-0 cursor-pointer text-start"
                  >
                    <span className="block truncate font-bold">
                      {order.customer?.name ?? labels.unnamedCustomer}
                    </span>
                    <span className="block text-xs tabular-nums text-muted-foreground">
                      {formatDateTime(order.created_at, locale)}
                    </span>
                  </button>
                </span>
                <span role="cell" aria-colindex={3} className="hidden md:block">
                  <StatusPill status={order.status} label={statusLabels[order.status]} />
                </span>
                <span
                  role="cell"
                  aria-colindex={4}
                  className="hidden min-w-0 truncate text-sm text-muted-foreground md:block"
                >
                  {order.items.map((i) => i.name).join(locale === "ar" ? "، " : ", ")}
                </span>
                <span role="cell" aria-colindex={5} className="hidden font-bold tabular-nums md:block">
                  {formatMoneyEGP(order.total, locale)}
                </span>
                <span role="cell" aria-colindex={6} className="hidden md:block">
                  <PaymentBadge
                    status={order.payment_status}
                    paidLabel={labels.paymentPaid}
                    unpaidLabel={
                      order.payment_method === "cod" ? labels.paymentCodDue : labels.paymentUnpaid
                    }
                  />
                </span>
                <span role="cell" aria-colindex={7} className="flex items-center gap-1">
                  {waLink && (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${labels.whatsappConfirm} (${labels.opensInNewTab})`}
                      className="grid size-11 place-items-center rounded-full bg-success text-success-foreground hover:bg-success-hover"
                    >
                      <CheckCheck className="size-4.5" aria-hidden="true" />
                    </a>
                  )}
                  <MoveMenu
                    order={order}
                    locale={locale}
                    labels={labels}
                    statusLabels={statusLabels}
                    onMove={onMove}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function OrderDrawerContent({
  order,
  locale,
  statusLabels,
  labels,
  onClose,
}: {
  order: OrderDetail;
  locale: Locale;
  statusLabels: Record<OrderStatus, string>;
  labels: OrdersBoardLabels;
  onClose: () => void;
}) {
  const customer = order.customer;
  const waLink = customer?.phone_e164
    ? buildWhatsAppLink(
        customer.phone_e164,
        buildConfirmationMessage({
          customerName: customer.name,
          items: order.items,
          total: order.total,
          address: customer.default_address,
        }),
      )
    : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4 pe-14">
        <SheetTitle className="min-w-0 flex-1 truncate">
          {customer?.name ?? labels.unnamedCustomer}
        </SheetTitle>
        <StatusPill status={order.status} label={statusLabels[order.status]} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
        <section className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {customer?.phone_e164 && (
            <p className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm font-semibold text-muted-foreground">{labels.phone}</span>
              <span dir="ltr" className="tabular-nums">{customer.phone_e164}</span>
            </p>
          )}
          {customer?.default_address && (
            <p className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm font-semibold text-muted-foreground">{labels.address}</span>
              <span className="text-end">{customer.default_address}</span>
            </p>
          )}
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{labels.payment}</span>
            <span className="flex items-center gap-2">
              <PaymentBadge
                status={order.payment_status}
                paidLabel={labels.paymentPaid}
                unpaidLabel={
                  order.payment_method === "cod" ? labels.paymentCodDue : labels.paymentUnpaid
                }
              />
              {order.payment_status !== "paid" && (
                <MarkCollectedButton
                  orderId={order.id}
                  locale={locale}
                  labels={{
                    markCollected: labels.markCollected,
                    markedPaid: labels.markedPaid,
                    undo: labels.undo,
                    connectionError: labels.connectionError,
                  }}
                />
              )}
            </span>
          </p>
          {order.paid_at && (
            <p className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm font-semibold text-muted-foreground">{labels.paidAt}</span>
              <span className="tabular-nums">{formatDateTime(order.paid_at, locale)}</span>
            </p>
          )}
          {order.delivery_date && (
            <p className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-sm font-semibold text-muted-foreground">{labels.deliveryDate}</span>
              <span className="tabular-nums">{order.delivery_date}</span>
            </p>
          )}
          {order.notes && (
            <p className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="shrink-0 text-sm font-semibold text-muted-foreground">{labels.notes}</span>
              <span className="text-end">{order.notes}</span>
            </p>
          )}
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{labels.subtotal}</span>
            <span className="tabular-nums">{formatMoneyEGP(order.items_subtotal, locale)}</span>
          </p>
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{labels.deliveryFeeLabel}</span>
            <span className="tabular-nums">{formatMoneyEGP(order.delivery_fee, locale)}</span>
          </p>
          <p className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm font-semibold text-muted-foreground">{labels.total}</span>
            <span className="text-lg font-bold tabular-nums text-accent">
              {formatMoneyEGP(order.total, locale)}
            </span>
          </p>
        </section>

        <div className="flex flex-wrap gap-2">
          {customer && (
            <Link href={`/customers/${customer.id}`} className={buttonCls({ variant: "secondary", size: "sm" })}>
              {labels.viewCustomer}
              <Eye className="size-4" aria-hidden="true" />
            </Link>
          )}
          {order.source_capture && (
            <Link
              href={`/captures/${order.source_capture.id}`}
              className={buttonCls({ variant: "secondary", size: "sm" })}
            >
              {labels.viewCapture}
            </Link>
          )}
          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className={buttonCls({ variant: "whatsapp", size: "sm" })}
            >
              {labels.whatsappConfirm}
              <span className="sr-only"> ({labels.opensInNewTab})</span>
            </a>
          )}
        </div>

        <section aria-labelledby="drawer-items-heading">
          <h3 id="drawer-items-heading" className="mb-2 font-bold">
            {labels.itemsHeading}
          </h3>
          {order.items.length === 0 ? (
            <p className="text-muted-foreground">{labels.noItems}</p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.name}</span>
                    {i.variant && <span className="block text-sm text-muted-foreground">{i.variant}</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    ×{formatCount(i.quantity, locale)}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold">
                    {formatMoneyEGP(i.unit_price * i.quantity, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="drawer-events-heading">
          <h3 id="drawer-events-heading" className="mb-2 font-bold">
            {labels.eventsHeading}
          </h3>
          {order.history.length === 0 ? (
            <p className="text-muted-foreground">{labels.noEvents}</p>
          ) : (
            <ol className="relative ms-2 flex flex-col gap-4 border-s border-border ps-5">
              {order.history.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -start-[1.7rem] top-1.5 size-3 rounded-full border-2 border-background",
                      STATUS_DOT[e.to_status],
                    )}
                  />
                  <p className="font-semibold">
                    {e.from_status
                      ? `${statusLabels[e.from_status]} ${labels.statusFlowArrow} `
                      : ""}
                    {statusLabels[e.to_status]}
                  </p>
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {formatDateTime(e.changed_at, locale)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <TransitionButtons
          orderId={order.id}
          allowedNext={STATUS_FLOW[order.status] ?? []}
          locale={locale}
          t={{
            transition: {
              labels: {
                preparing: statusLabels.preparing,
                shipped: statusLabels.shipped,
                delivered: statusLabels.delivered,
                cancelled: statusLabels.cancelled,
              },
              updating: labels.undo,
              movedToast: labels.moveTo,
              undoMove: labels.undo,
              moveFailed: labels.connectionError,
            },
            connectionError: labels.connectionError,
          }}
          onMoved={onClose}
        />
      </div>
    </div>
  );
}
