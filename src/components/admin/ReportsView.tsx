import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Search,
  Ticket,
  CreditCard,
  CheckCircle2,
  XCircle,
  Users,
  Calendar,
  Filter,
  RotateCcw,
  Route,
  Clock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { VerificationLog } from '../../types';
import {
  formatArabicDateTime,
  formatArabicDateOnly,
  getTodayISODate,
  isMatchingFilterDate
} from '../../utils/date';

interface ReportsViewProps {
  logs: VerificationLog[];
  onRefresh: () => void;
}

interface TripReportStat {
  tripNumber: string;
  count: number;
  latestAt: string;
  routes: string[];
  percentage: number;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ logs, onRefresh }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrip, setSelectedTrip] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'AUTHORIZED' | 'NOT_AUTHORIZED'>('CONFIRMED');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    onRefresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // All logs with confirmed boarding details (National ID + Trip Number)
  const confirmedLogs = useMemo(
    () => logs.filter((l) => Boolean(l.nationalId && l.tripNumber)),
    [logs]
  );

  // Per-trip passenger statistics
  const tripStats = useMemo<TripReportStat[]>(() => {
    const map = new Map<string, { tripNumber: string; count: number; latestAt: string; routes: Set<string> }>();
    for (const log of confirmedLogs) {
      const rawTrip = (log.tripNumber || '').trim();
      if (!rawTrip) continue;
      const key = rawTrip.toUpperCase();
      const timestamp = log.boardingConfirmedAt || log.checkedAt;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (timestamp > existing.latestAt) existing.latestAt = timestamp;
        if (log.allowedRoute) existing.routes.add(log.allowedRoute);
      } else {
        const routes = new Set<string>();
        if (log.allowedRoute) routes.add(log.allowedRoute);
        map.set(key, {
          tripNumber: rawTrip,
          count: 1,
          latestAt: timestamp,
          routes,
        });
      }
    }

    const totalConfirmed = confirmedLogs.length;
    return Array.from(map.values())
      .map((item) => ({
        tripNumber: item.tripNumber,
        count: item.count,
        latestAt: item.latestAt,
        routes: Array.from(item.routes),
        percentage: totalConfirmed > 0 ? Math.round((item.count / totalConfirmed) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.latestAt.localeCompare(a.latestAt));
  }, [confirmedLogs]);

  // KPI metrics
  const kpis = useMemo(() => {
    const todayStr = getTodayISODate();
    const todayConfirmed = confirmedLogs.filter((l) =>
      isMatchingFilterDate(l.boardingConfirmedAt || l.checkedAt, todayStr)
    ).length;
    const totalAuthorized = logs.filter((l) => l.result === 'AUTHORIZED').length;
    const confirmationRate =
      totalAuthorized > 0 ? Math.round((confirmedLogs.length / totalAuthorized) * 100) : 0;

    return {
      totalConfirmed: confirmedLogs.length,
      uniqueTrips: tripStats.length,
      todayConfirmed,
      confirmationRate,
    };
  }, [logs, confirmedLogs, tripStats]);

  // Filtered detailed report rows
  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const hasBoarding = Boolean(log.nationalId && log.tripNumber);

      if (statusFilter === 'CONFIRMED' && !hasBoarding) return false;
      if (statusFilter === 'AUTHORIZED' && log.result !== 'AUTHORIZED') return false;
      if (statusFilter === 'NOT_AUTHORIZED' && log.result !== 'NOT_AUTHORIZED') return false;

      if (selectedTrip !== 'ALL') {
        if (!log.tripNumber || log.tripNumber.trim().toUpperCase() !== selectedTrip.toUpperCase()) {
          return false;
        }
      }

      if (dateFilter) {
        if (!isMatchingFilterDate(log.boardingConfirmedAt || log.checkedAt, dateFilter)) return false;
      }

      if (q) {
        const matches =
          (log.employeeNumber && log.employeeNumber.toLowerCase().includes(q)) ||
          (log.employeeName && log.employeeName.toLowerCase().includes(q)) ||
          (log.nationalId && log.nationalId.toLowerCase().includes(q)) ||
          (log.tripNumber && log.tripNumber.toLowerCase().includes(q)) ||
          (log.allowedRoute && log.allowedRoute.toLowerCase().includes(q));
        if (!matches) return false;
      }

      return true;
    });
  }, [logs, searchQuery, selectedTrip, statusFilter, dateFilter]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedTrip('ALL');
    setStatusFilter('CONFIRMED');
    setDateFilter('');
  };

  const handleSelectTripCard = (tripNumber: string) => {
    if (selectedTrip.toUpperCase() === tripNumber.toUpperCase()) {
      setSelectedTrip('ALL');
    } else {
      setSelectedTrip(tripNumber);
      if (statusFilter === 'NOT_AUTHORIZED') {
        setStatusFilter('CONFIRMED');
      }
    }
  };

  // Export Multi-sheet Excel (.xlsx) including National ID & Trip Number + Trip Summary sheet
  const handleExportExcel = () => {
    const detailRows = filteredLogs.map((log, index) => ({
      '#': index + 1,
      'الرقم الوظيفي': log.employeeNumber || '',
      'اسم الموظف': log.employeeName || '-',
      'رقم بطاقة الأحوال': log.nationalId || '-',
      'رقم الرحلة': log.tripNumber || '-',
      'جهة السفر': log.allowedRoute || '-',
      'نتيجة التحقق': log.result === 'AUTHORIZED' ? 'مصرح له الصعود بأمر إركاب' : 'ليس لديه أمر إركاب موظف',
      'حالة تأكيد الإركاب': log.nationalId && log.tripNumber ? 'مؤكد بالهوية والرحلة' : 'تحقق فقط',
      'تاريخ ووقت التحقق': formatArabicDateTime(log.checkedAt),
      'تاريخ ووقت تأكيد البيانات': log.boardingConfirmedAt ? formatArabicDateTime(log.boardingConfirmedAt) : '-',
      'القائمة المعتمدة': log.listTitle || '-',
    }));

    const tripSummaryRows = tripStats.map((t, index) => ({
      '#': index + 1,
      'رقم الرحلة': t.tripNumber,
      'عدد الركاب المؤكدين': t.count,
      'النسبة من الإجمالي': `${t.percentage}%`,
      'الوجهات المسجلة': t.routes.length > 0 ? t.routes.join('، ') : '-',
      'آخر تأكيد صعود': formatArabicDateTime(t.latestAt),
    }));

    const wb = XLSX.utils.book_new();

    // Sheet 1: Detailed Passengers Report
    const wsDetail = XLSX.utils.json_to_sheet(detailRows);
    wsDetail['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 16 },
      { wch: 22 },
      { wch: 26 },
      { wch: 22 },
      { wch: 24 },
      { wch: 24 },
      { wch: 22 },
    ];
    // Preserve leading zeros on Employee Number (col B), National ID (col D), Trip Number (col E)
    for (let r = 1; r <= detailRows.length; r++) {
      for (const col of [1, 3, 4]) {
        const addr = XLSX.utils.encode_cell({ r, c: col });
        if (wsDetail[addr]) {
          wsDetail[addr].t = 's';
          wsDetail[addr].v = String(wsDetail[addr].v);
        }
      }
    }
    XLSX.utils.book_append_sheet(wb, wsDetail, 'تقرير_الركاب_التفصيلي');

    // Sheet 2: Trip Summary Statistics
    const wsSummary = XLSX.utils.json_to_sheet(
      tripSummaryRows.length > 0
        ? tripSummaryRows
        : [{ 'ملاحظة': 'لا توجد رحلات مؤكدة مسجلة حتى الآن' }]
    );
    wsSummary['!cols'] = [
      { wch: 6 },
      { wch: 18 },
      { wch: 20 },
      { wch: 18 },
      { wch: 28 },
      { wch: 24 },
    ];
    for (let r = 1; r <= tripSummaryRows.length; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: 1 });
      if (wsSummary[addr]) {
        wsSummary[addr].t = 's';
        wsSummary[addr].v = String(wsSummary[addr].v);
      }
    }
    XLSX.utils.book_append_sheet(wb, wsSummary, 'إحصائية_الرحلات');

    const dateStamp = new Date().toISOString().slice(0, 10);
    const suffix = selectedTrip !== 'ALL' ? `_رحلة_${selectedTrip}` : '';
    XLSX.writeFile(wb, `تقرير_أوامر_الإركاب_والرحلات${suffix}_${dateStamp}.xlsx`);
  };

  // Export CSV (UTF-8 BOM)
  const handleExportCsv = () => {
    const headers = [
      'الرقم الوظيفي',
      'اسم الموظف',
      'رقم بطاقة الأحوال',
      'رقم الرحلة',
      'جهة السفر',
      'نتيجة التحقق',
      'حالة تأكيد الإركاب',
      'تاريخ ووقت التحقق',
      'تاريخ ووقت تأكيد البيانات',
      'القائمة المعتمدة',
    ];

    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;

    const rows = filteredLogs.map((log) => [
      log.employeeNumber || '',
      log.employeeName || '-',
      log.nationalId || '-',
      log.tripNumber || '-',
      log.allowedRoute || '-',
      log.result === 'AUTHORIZED' ? 'مصرح له الصعود بأمر إركاب' : 'ليس لديه أمر إركاب موظف',
      log.nationalId && log.tripNumber ? 'مؤكد بالهوية والرحلة' : 'تحقق فقط',
      formatArabicDateTime(log.checkedAt),
      log.boardingConfirmedAt ? formatArabicDateTime(log.boardingConfirmedAt) : '-',
      log.listTitle || '-',
    ]);

    const csvContent =
      '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const suffix = selectedTrip !== 'ALL' ? `_رحلة_${selectedTrip}` : '';
    link.href = url;
    link.download = `تقرير_الرحلات_والركاب${suffix}_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const todayIso = getTodayISODate();

  return (
    <div className="space-y-6">
      {/* Print-Only Formal Header */}
      <div className="hidden print:block border-b-2 border-[#002B49] pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-[#002B49]">
              تقرير أوامر الإركاب والركاب المؤكدين - الخطوط الحديدية السعودية (SAR)
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              تاريخ إصدار التقرير: {formatArabicDateTime(new Date().toISOString())}
              {selectedTrip !== 'ALL' && ` | رقم الرحلة: ${selectedTrip}`}
              {dateFilter && ` | التاريخ المحدد: ${dateFilter}`}
            </p>
          </div>
          <div className="text-left text-xs font-bold text-[#008269]">
            إجمالي السجلات بالتقرير: {filteredLogs.length}
          </div>
        </div>
      </div>

      {/* Screen Header & Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-black text-[#002B49] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#008269]" />
            <span>التقارير وإحصائيات الرحلات</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تقارير تفصيلية مرتبطة برقم بطاقة الأحوال ورقم الرحلة مع إحصائيات الركاب المؤكدين وتصدير فوري
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#008269] ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            id="btn-reports-export-excel"
            onClick={handleExportExcel}
            disabled={filteredLogs.length === 0 && tripStats.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#008269] hover:bg-[#006854] text-white text-xs font-bold transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            id="btn-reports-export-csv"
            onClick={handleExportCsv}
            disabled={filteredLogs.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#002B49] hover:bg-[#001D33] text-white text-xs font-bold transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#D0A85C]" />
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            id="btn-reports-print"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#002B49] text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#002B49]" />
            <span>طباعة التقرير</span>
          </button>
        </div>
      </div>

      {/* Report KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#002B49]">إجمالي الركاب المؤكدين</span>
            <div className="w-8 h-8 rounded-xl bg-[#008269]/10 text-[#008269] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#008269] font-mono">
            {kpis.totalConfirmed.toLocaleString('ar-SA')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            مسجلون برقم هوية ورقم رحلة
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#002B49]">عدد الرحلات المسجلة</span>
            <div className="w-8 h-8 rounded-xl bg-[#002B49]/10 text-[#002B49] flex items-center justify-center">
              <Ticket className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#002B49] font-mono">
            {kpis.uniqueTrips.toLocaleString('ar-SA')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            أرقام رحلات نشطة في السجلات
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#002B49]">ركاب اليوم المؤكدين</span>
            <div className="w-8 h-8 rounded-xl bg-[#D0A85C]/15 text-[#9B7A36] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#002B49] font-mono">
            {kpis.todayConfirmed.toLocaleString('ar-SA')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            تاريخ اليوم: {formatArabicDateOnly(new Date().toISOString())}
          </div>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#002B49]">نسبة استكمال بيانات الإركاب</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#008269] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#008269] font-mono">
            {kpis.confirmationRate}%
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            من إجمالي عمليات التحقق المصرحة
          </div>
        </div>
      </div>

      {/* Per-Trip Confirmed Passenger Statistics */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-[#002B49] flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#008269]" />
              <span>إحصائية عدد الركاب المؤكدين لكل رقم رحلة</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 print:hidden">
              انقر على أي رحلة لتصفية جدول التقرير التفصيلي بالأسفل وعرض ركابها فقط
            </p>
          </div>
          {selectedTrip !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedTrip('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer self-start sm:self-auto print:hidden"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إظهار جميع الرحلات</span>
            </button>
          )}
        </div>

        {tripStats.length === 0 ? (
          <div className="py-10 text-center text-slate-400 text-xs">
            لا توجد بيانات رحلات مؤكدة بعد. ستظهر إحصائيات عدد الركاب لكل رقم رحلة هنا تلقائياً عند إتمام التحقق وإدخال بيانات الهوية والرحلة.
          </div>
        ) : (
          <div className="overflow-x-auto mt-4 print:overflow-visible">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-[#F4F7F9] border-b border-slate-200 text-slate-600 font-bold">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">رقم الرحلة</th>
                  <th className="py-3 px-4">عدد الركاب المؤكدين</th>
                  <th className="py-3 px-4">النسبة من الإجمالي</th>
                  <th className="py-3 px-4">الوجهات المسجلة</th>
                  <th className="py-3 px-4">آخر تأكيد صعود</th>
                  <th className="py-3 px-4 text-center print:hidden">تصفية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tripStats.map((trip, idx) => {
                  const isActive = selectedTrip.toUpperCase() === trip.tripNumber.toUpperCase();
                  return (
                    <tr
                      key={trip.tripNumber}
                      onClick={() => handleSelectTripCard(trip.tripNumber)}
                      className={`transition-colors cursor-pointer ${
                        isActive ? 'bg-[#E8F8F4]' : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono text-slate-400 font-bold">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono font-black text-xs dir-ltr border ${
                            isActive
                              ? 'bg-[#008269] text-white border-[#008269]'
                              : 'bg-[#E8F8F4] text-[#005443] border-[#8EDECB]'
                          }`}
                        >
                          <Ticket className="w-3.5 h-3.5" />
                          <span>{trip.tripNumber}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono font-black text-sm text-[#002B49]">
                          {trip.count.toLocaleString('ar-SA')}
                        </span>
                        <span className="text-slate-500 mr-1.5 font-semibold">
                          {trip.count === 1 ? 'راكب مؤكد' : 'ركاب مؤكدين'}
                        </span>
                      </td>
                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#008269] rounded-full"
                              style={{ width: `${Math.max(trip.percentage, 4)}%` }}
                            />
                          </div>
                          <span className="font-mono font-bold text-[#008269] text-[11px] w-9 text-left">
                            {trip.percentage}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {trip.routes.length > 0 ? (
                          <div className="flex items-center gap-1">
                            <Route className="w-3.5 h-3.5 text-[#008269] shrink-0" />
                            <span>{trip.routes.join('، ')}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                        {formatArabicDateTime(trip.latestAt)}
                      </td>
                      <td className="py-3 px-4 text-center print:hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectTripCard(trip.tripNumber);
                          }}
                          className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#002B49] text-white'
                              : 'bg-slate-100 hover:bg-[#008269] hover:text-white text-[#002B49]'
                          }`}
                        >
                          {isActive ? 'محدد حالياً' : 'عرض الركاب'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filters Toolbar (Hidden on Print) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#002B49]">
            <Filter className="w-4 h-4 text-[#008269]" />
            <span>البحث والتصفية المتقدمة للتقرير</span>
          </div>
          {(searchQuery || selectedTrip !== 'ALL' || statusFilter !== 'CONFIRMED' || dateFilter) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#008269] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>إعادة ضبط التصفية</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث برقم الرحلة، الهوية، الرقم الوظيفي..."
              className="w-full h-10 px-4 pr-9 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008269]/20 focus:border-[#008269]"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          {/* Trip Filter */}
          <select
            value={selectedTrip}
            onChange={(e) => setSelectedTrip(e.target.value)}
            className="h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:border-[#008269] font-semibold text-slate-700 cursor-pointer"
          >
            <option value="ALL">جميع الرحلات ({tripStats.length})</option>
            {tripStats.map((t) => (
              <option key={t.tripNumber} value={t.tripNumber}>
                رقم الرحلة: {t.tripNumber} ({t.count} راكب)
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'CONFIRMED' | 'AUTHORIZED' | 'NOT_AUTHORIZED')}
            className="h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:border-[#008269] font-semibold text-slate-700 cursor-pointer"
          >
            <option value="CONFIRMED">الركاب المؤكدون فقط (هوية + رحلة)</option>
            <option value="ALL">جميع السجلات</option>
            <option value="AUTHORIZED">المصرح لهم بالصعود</option>
            <option value="NOT_AUTHORIZED">غير المصرح لهم</option>
          </select>

          {/* Date Filter */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="flex-1 h-10 px-3 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:border-[#008269] font-mono text-slate-700"
            />
            <button
              type="button"
              onClick={() => setDateFilter(dateFilter === todayIso ? '' : todayIso)}
              className={`h-10 px-3 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                dateFilter === todayIso
                  ? 'bg-[#008269] text-white border-[#008269]'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              اليوم
            </button>
          </div>
        </div>
      </div>

      {/* Detailed Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#002B49]">
              التقرير التفصيلي للركاب وسجلات الإركاب
              {selectedTrip !== 'ALL' && (
                <span className="mr-2 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#E8F8F4] text-[#005443] border border-[#8EDECB] text-xs font-mono dir-ltr">
                  رحلة {selectedTrip}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يعرض هذا الجدول نفس البيانات التي سيتم تضمينها عند التصدير إلى Excel أو CSV أو الطباعة
            </p>
          </div>
          <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
            عدد السجلات المطابقة:{' '}
            <span className="font-mono font-black text-[#002B49]">{filteredLogs.length}</span>
          </div>
        </div>

        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-[#F4F7F9] border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3.5 px-4">#</th>
                <th className="py-3.5 px-4">الرقم الوظيفي</th>
                <th className="py-3.5 px-4">اسم الموظف</th>
                <th className="py-3.5 px-4">رقم بطاقة الأحوال</th>
                <th className="py-3.5 px-4">رقم الرحلة</th>
                <th className="py-3.5 px-4">جهة السفر</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4">تاريخ ووقت التأكيد / التحقق</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    لا توجد سجلات تطابق معايير التقرير الحالية.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log, index) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-400 font-bold">{index + 1}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#002B49] text-sm dir-ltr text-right">
                      {log.employeeNumber}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800">
                      {log.employeeName || '-'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#002B49] dir-ltr text-right whitespace-nowrap">
                      {log.nationalId ? (
                        <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 text-xs">
                          <CreditCard className="w-3.5 h-3.5 text-[#008269]" />
                          <span>{log.nationalId}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal font-sans">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap">
                      {log.tripNumber ? (
                        <span className="inline-flex items-center gap-1 bg-[#E8F8F4] text-[#005443] px-2.5 py-1 rounded-md border border-[#8EDECB] text-xs dir-ltr">
                          <Ticket className="w-3.5 h-3.5 text-[#008269]" />
                          <span>{log.tripNumber}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 font-normal font-sans">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      {log.allowedRoute || '-'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {log.nationalId && log.tripNumber ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#008269]/15 text-[#008269] font-black text-[11px] border border-[#008269]/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>مؤكد للإركاب</span>
                        </span>
                      ) : log.result === 'AUTHORIZED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px] border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>مصرح (دون تسجيل رحلة)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 font-bold text-[11px] border border-rose-300">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>غير مصرح</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatArabicDateTime(log.boardingConfirmedAt || log.checkedAt)}</span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
