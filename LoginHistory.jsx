import { useEffect, useMemo, useState } from "react";
import { Search, Shield } from "lucide-react";

import api from "../api/client";
import Pagination from "../components/common/Pagination";
import { useNotification } from "../contexts/NotificationContext";
import { DISPLAY_TIMEZONE_LABEL, formatDateTime } from "../utils/datetime";

function getPageNumbers(page, totalPages) {
  const values = [];
  for (let index = 1; index <= totalPages; index += 1) {
    if (index === 1 || index === totalPages || Math.abs(index - page) <= 1) {
      values.push(index);
    } else if (values[values.length - 1] !== "...") {
      values.push("...");
    }
  }
  return values;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function LoginHistoryPage() {
  const { notifyError } = useNotification();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    if (fromDate && toDate && toDate < fromDate) {
      setToDate(fromDate);
    }
  }, [fromDate, toDate]);

  const load = async (
    targetPage = page,
    targetPageSize = pageSize,
    targetSearch = searchQuery,
    targetFrom = fromDate,
    targetTo = toDate,
  ) => {
    setLoading(true);
    try {
      const { data } = await api.get("/users/login-history", {
        params: {
          page: targetPage,
          page_size: targetPageSize,
          search: targetSearch,
          from_date: targetFrom || undefined,
          to_date: targetTo || undefined,
        },
      });
      const sortedRows = [...(data.rows || [])].sort((a, b) => {
        const aTime = a?.created_at
          ? Date.parse(a.created_at)
          : Date.parse(a?.last_logged_in || "") || 0;
        const bTime = b?.created_at
          ? Date.parse(b.created_at)
          : Date.parse(b?.last_logged_in || "") || 0;
        return bTime - aTime;
      });
      setRows(sortedRows);
      setTotalItems(Number(data?.pagination?.total || 0));
    } catch (err) {
      setRows([]);
      setTotalItems(0);
      notifyError(
        err?.response?.data?.detail || "Unable to load login history",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page, pageSize, searchQuery, fromDate, toDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, searchQuery, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pageNumbers = useMemo(
    () => getPageNumbers(page, totalPages),
    [page, totalPages],
  );

  return (
    <div className="portal-page-shell users-page-shell">
      {/* <section className="panel portal-section-panel users-title-band">
        <div className="users-title-band-inner">
          <span className="users-title-icon" />
          <strong className="users-title-main">Login History</strong>
        </div>
      </section> */}

      <div className="page-header">
        <div>
          <h1 className="page-title">User Login History</h1>
          <p className="page-subtitle">
            Search and review portal sign-in activity
            {!loading ? (
              <>
                {" "}
                - <strong>{totalItems}</strong> entries
              </>
            ) : null}
          </p>
        </div>
      </div>

      <div className="panel" style={{ padding: 0, overflow: "hidden" }}>
        <div
          className="toolbar"
          style={{
            padding: "14px 16px",
            borderBottom: "1px solid var(--line)",
            display: "grid",
            gridTemplateColumns: "1.2fr auto auto",
            gap: 16,
          }}
        >
          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Search
            </label>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                position: "relative",
              }}
            >
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: 10,
                  color: "var(--muted)",
                }}
              />
              <input
                className="input search-input"
                placeholder="Search name, email, token ID, IP"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                style={{ paddingLeft: 34 }}
              />
            </div>
          </div>

          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Login From
            </label>
            <input
              type="date"
              className="input"
              max={todayIso()}
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--ink)",
                display: "block",
                marginBottom: 6,
              }}
            >
              Login To
            </label>
            <input
              type="date"
              className="input"
              min={fromDate || undefined}
              max={todayIso()}
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <div className="table-wrap" style={{ border: "none", borderRadius: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Token ID</th>
                <th>Email</th>
                <th>IP Address</th>
                <th>Last Logged In ({DISPLAY_TIMEZONE_LABEL})</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>
                    <div className="spinner-wrap">
                      <div className="spinner" />
                    </div>
                  </td>
                </tr>
              ) : null}

              {!loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="empty-state">
                      <Shield size={36} className="empty-icon" />
                      <p className="empty-title">No login history found</p>
                      <p className="empty-desc">
                        Try adjusting search text or date filters
                      </p>
                    </div>
                  </td>
                </tr>
              ) : null}

              {!loading
                ? rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>
                        <code
                          style={{
                            fontSize: 12,
                            background: "var(--panel-2)",
                            padding: "2px 6px",
                            borderRadius: 4,
                            border: "1px solid var(--line)",
                            fontFamily: "monospace",
                          }}
                        >
                          {row.token_id}
                        </code>
                      </td>
                      <td>{row.email}</td>
                      <td>{row.ip_address || "-"}</td>
                      <td>{formatDateTime(row.last_logged_in)}</td>
                    </tr>
                  ))
                : null}
            </tbody>
          </table>
        </div>

        {!loading && totalItems > 0 ? (
          <Pagination
            page={page}
            totalPages={totalPages}
            pageNumbers={pageNumbers}
            start={start}
            end={end}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            style={{ padding: "0 16px" }}
          />
        ) : null}
      </div>
    </div>
  );
}
