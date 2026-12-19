"use client";

import { Auction, AuctionFormValues } from "@/types/pages/Auctions";
import {
  useDeleteAuctionMutation,
  useUpdateAuctionMutation,
} from "@/state/internal/auctionsApi";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "@/components/i18n/LocalizedLink";
import { useEffect, useMemo, useRef, useState } from "react";
import ConfirmDeleteModal from "@/components/modals/ConfirmDeleteModal";
import AuctionModal from "@/app/[locale]/(authenticated)/products/AuctionModal";
import { auctionToFormValues } from "@/utils/auctionForm";
import {
  AUCTION_STATUS,
  auctionStatusLabel,
  auctionStatusTone,
  type AuctionStatus,
} from "@/constants/auctionStatus";

export type AuctionTableSortKey =
  | "productId"
  | "name"
  | "productCategory"
  | "brand"
  | "condition"
  | "price"
  | "bidCount"
  | "biddingEndsAt"
  | "status"
  | "description";

type SortDir = "asc" | "desc";

type PageSizeOption = 5 | 10 | 15;

const PAGE_SIZE_OPTIONS: PageSizeOption[] = [5, 10, 15];

const COLUMNS: {
  key: AuctionTableSortKey;
  label: string;
  align?: "right";
}[] = [
  { key: "name", label: "Name" },
  { key: "productCategory", label: "Category" },
  { key: "brand", label: "Brand" },
  { key: "condition", label: "Condition" },
  { key: "price", label: "Price", align: "right" },
  { key: "bidCount", label: "Bids", align: "right" },
  { key: "biddingEndsAt", label: "Ends" },
  { key: "status", label: "Status" },
  { key: "description", label: "Description" },
];

function getSortValue(
  p: Auction,
  key: AuctionTableSortKey,
): string | number {
  switch (key) {
    case "price":
    case "bidCount":
      return p[key];
    case "biddingEndsAt":
      return new Date(p.biddingEndsAt).getTime();
    default:
      return String(p[key] ?? "");
  }
}

function compareAuctions(
  a: Auction,
  b: Auction,
  key: AuctionTableSortKey,
  dir: SortDir,
): number {
  const va = getSortValue(a, key);
  const vb = getSortValue(b, key);
  const mult = dir === "asc" ? 1 : -1;
  if (typeof va === "number" && typeof vb === "number") {
    if (va !== vb) return (va - vb) * mult;
  } else {
    const cmp = String(va).localeCompare(String(vb), undefined, {
      sensitivity: "base",
    });
    if (cmp !== 0) return cmp * mult;
  }
  return a.productId.localeCompare(b.productId);
}

/** Matches product detail page status chips for consistency. */
function statusTone(status: AuctionStatus) {
  return auctionStatusTone(status);
}

export type AuctionsDataTableProps = {
  auctions: Auction[];
};

export function AuctionsDataTable({ auctions }: AuctionsDataTableProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAuction, setEditingAuction] = useState<Auction | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(5);
  const [sortKey, setSortKey] = useState<AuctionTableSortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [deleteAuction, { isLoading: isDeleteLoading }] =
    useDeleteAuctionMutation();
  const [updateAuction, updateAuctionState] = useUpdateAuctionMutation();

  const modalDefaultValues = useMemo(
    () => (editingAuction ? auctionToFormValues(editingAuction) : undefined),
    [editingAuction],
  );

  async function handleUpdateAuction(auctionData: AuctionFormValues) {
    if (!editingAuction) return;
    try {
      await updateAuction({
        productId: editingAuction.productId,
        ...auctionData,
      }).unwrap();
      setIsModalOpen(false);
      setEditingAuction(null);
    } catch {
      window.alert("Could not update this auction. Please try again.");
    }
  }
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);

  const sorted = useMemo(() => {
    const copy = [...auctions];
    copy.sort((a, b) => compareAuctions(a, b, sortKey, sortDir));
    return copy;
  }, [auctions, sortKey, sortDir]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, page, pageSize]);

  useEffect(() => {
    const valid = new Set(auctions.map((p) => p.productId));
    setSelectedIds((prev) => {
      let pruned = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (valid.has(id)) next.add(id);
        else pruned = true;
      });
      return pruned ? next : prev;
    });
  }, [auctions]);

  const selectedOnListCount = useMemo(() => {
    let n = 0;
    for (const p of sorted) {
      if (selectedIds.has(p.productId)) n += 1;
    }
    return n;
  }, [sorted, selectedIds]);

  useEffect(() => {
    const el = selectAllRef.current;
    if (!el) return;
    const n = sorted.length;
    el.indeterminate = selectedOnListCount > 0 && selectedOnListCount < n;
  }, [sorted.length, selectedOnListCount]);

  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(page * pageSize, total);

  function handleSortClick(key: AuctionTableSortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  }

  function handlePageSizeChange(next: PageSizeOption) {
    setPageSize(next);
    setPage(1);
  }

  function ariaSortFor(
    key: AuctionTableSortKey,
  ): "ascending" | "descending" | "none" {
    if (key !== sortKey) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  const [deletingAuction, setDeletingAuction] = useState<Auction | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleConfirmDelete() {
    if (!deletingAuction) return;
    setDeleteError(null);
    try {
      await deleteAuction(deletingAuction.productId).unwrap();
      setSelectedIds((prev) => {
        if (!prev.has(deletingAuction.productId)) return prev;
        const next = new Set(prev);
        next.delete(deletingAuction.productId);
        return next;
      });
      setDeletingAuction(null);
    } catch {
      setDeleteError("Could not delete this auction. Please try again.");
    }
  }

  function handleToggleRow(productId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  }

  function handleToggleSelectAll() {
    setSelectedIds((prev) => {
      const allSelected =
        sorted.length > 0 && sorted.every((p) => prev.has(p.productId));
      if (allSelected) return new Set();
      return new Set(sorted.map((p) => p.productId));
    });
  }

  const allOnListSelected =
    sorted.length > 0 && selectedOnListCount === sorted.length;

  return (
    <div className="mt-5">
      <div className="table-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="table-surface-header">
              <tr>
                <th
                  scope="col"
                  className="w-10 whitespace-nowrap px-3 py-3 text-center"
                >
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    checked={allOnListSelected}
                    onChange={handleToggleSelectAll}
                    disabled={sorted.length === 0}
                    aria-label="Select all auctions"
                    title="Select all auctions"
                  />
                </th>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={`whitespace-nowrap px-3 py-3 font-semibold text-gray-900 ${
                      col.align === "right" ? "text-right" : ""
                    }`}
                    aria-sort={ariaSortFor(col.key)}
                  >
                    <button
                      type="button"
                      className={`inline-flex w-full items-center gap-1 rounded px-1 py-0.5 text-left font-semibold text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 ${
                        col.align === "right" ? "justify-end text-right" : ""
                      }`}
                      onClick={() => handleSortClick(col.key)}
                    >
                      <span>{col.label}</span>
                      <span className="inline-flex shrink-0 flex-col leading-none">
                        <ChevronUp
                          className={`h-3 w-3 ${
                            sortKey === col.key && sortDir === "asc"
                              ? "text-blue-600"
                              : "text-gray-300"
                          }`}
                          aria-hidden
                        />
                        <ChevronDown
                          className={`-mt-1 h-3 w-3 ${
                            sortKey === col.key && sortDir === "desc"
                              ? "text-blue-600"
                              : "text-gray-300"
                          }`}
                          aria-hidden
                        />
                      </span>
                    </button>
                  </th>
                ))}
                <th
                  scope="col"
                  className="whitespace-nowrap px-3 py-3 text-right text-sm font-semibold text-gray-900"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pageItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={COLUMNS.length + 2}
                    className="px-3 py-8 text-center text-gray-500"
                  >
                    No auctions to display.
                  </td>
                </tr>
              ) : (
                pageItems.map((p, i) => (
                  <tr
                    key={p.productId}
                    className={`${
                      selectedIds.has(p.productId)
                        ? "bg-blue-50/90"
                        : i % 2 === 0
                          ? "bg-white"
                          : "bg-gray-50/80"
                    }`}
                  >
                    <td className="w-10 whitespace-nowrap px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        checked={selectedIds.has(p.productId)}
                        onChange={() => handleToggleRow(p.productId)}
                        aria-label={`Select ${p.name}`}
                      />
                    </td>
                    <td className="max-w-[10rem] truncate px-3 py-2 text-gray-800">
                      <Link
                        href={`/auctions/${p.productId}`}
                        className="text-blue-600 hover:underline"
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td className="max-w-[8rem] truncate px-3 py-2 text-gray-800">
                      {p.productCategory}
                    </td>
                    <td className="max-w-[8rem] truncate px-3 py-2 text-gray-800">
                      {p.brand}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-800">
                      {p.condition}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-800">
                      {p.price}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-800">
                      {p.bidCount}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-gray-800">
                      {new Date(p.biddingEndsAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <span
                        className={`inline-flex max-w-full items-center truncate rounded-full px-3 py-1 text-xs font-medium ring-1 ${statusTone(
                          p.status,
                        )}`}
                        title={auctionStatusLabel(p.status)}
                      >
                        {auctionStatusLabel(p.status)}
                      </span>
                    </td>
                    <td
                      className="max-w-xs truncate px-3 py-2 text-gray-700"
                      title={p.description}
                    >
                      {p.description}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-blue-600 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-40"
                          aria-label={`Edit ${p.name}`}
                          title="Edit"
                          disabled={updateAuctionState.isLoading}
                          onClick={() => {
                            setEditingAuction(p);
                            setIsModalOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-40"
                          aria-label={`Delete ${p.name}`}
                          title="Delete"
                          disabled={isDeleteLoading || p.status !== AUCTION_STATUS.Unlisted}
                          onClick={() => {
                            setDeleteError(null);
                            setDeletingAuction(p);
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* MUI DataGrid / TablePagination-style footer toolbar */}
        <div
          className="flex min-h-[52px] flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-gray-200 px-2 py-2 sm:gap-x-6 sm:px-3"
          role="toolbar"
          aria-label="Table pagination"
        >
          <div className="flex shrink-0 items-center gap-2 text-sm text-gray-700">
            <span id="inventory-page-size-label" className="whitespace-nowrap">
              Rows per page:
            </span>
            <select
              id="inventory-page-size"
              aria-labelledby="inventory-page-size-label"
              className="form-control w-auto min-w-[4.5rem] py-1 pl-2 pr-7"
              value={pageSize}
              onChange={(e) =>
                handlePageSizeChange(Number(e.target.value) as PageSizeOption)
              }
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <p className="shrink-0 whitespace-nowrap text-sm tabular-nums text-gray-700">
            {rangeStart}–{rangeEnd} of {total}
          </p>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-30"
              disabled={page <= 1}
              aria-label="Previous page"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-30"
              disabled={page >= totalPages}
              aria-label="Next page"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      <AuctionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingAuction(null);
        }}
        onSend={handleUpdateAuction}
        isAuctionLoading={updateAuctionState.isLoading}
        defaultValues={modalDefaultValues}
      />
      <ConfirmDeleteModal
        isOpen={deletingAuction !== null}
        title="Delete Auction"
        message={`Are you sure you want to delete "${deletingAuction?.name ?? ""}"? This action cannot be undone.`}
        isDeleting={isDeleteLoading}
        error={deleteError}
        onClose={() => {
          setDeletingAuction(null);
          setDeleteError(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
