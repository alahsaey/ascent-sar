import React, { useState, useMemo } from 'react';
import {
  Users,
  Calendar,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowUpRight,
  ShieldCheck,
  TrendingUp,
  FileUp,
  Download,
  TrainTrack,
  Smartphone,
  Tablet,
  Monitor,
  Globe,
  CreditCard,
  Ticket,
  Search,
  BarChart3,
  AlertTriangle,
  Lock,
  Copy,
  Trash2
} from 'lucide-react';
import { AdminUser, EmployeeList, VerificationLog } from '../../types';
import { formatArabicDateTime, getTodayISODate } from '../../utils/date';
import {
  analyzeListsStatus,
  getPeriodTypeLabelAr,
  isValidISODateString
} from '../../utils/listValidity';
import { parseUserAgentString } from '../../utils/device';
import { generateSampleExcelTemplate } from '../../services/excel';
import { deleteEmployeeList } from '../../services/db';
import { canDeleteLists } from '../../services/auth';
import { DeleteConfirmModal } from './DeleteConfirmModal';

interface AdminDashboardProps {
  stats: {
    activeList: EmployeeList | null;
    activeListsCount?: number;
    upcomingListsCount?: number;
    expiredListsCount?: number;
    duplicateListsCount?: number;
    latestList: EmployeeList | null;
    totalLists: number;
    activeEmployeesCount: number;
    totalVerifications: number;
    authorizedCount: number;
    notAuthorizedCount: number;
    confirmedBoardingCount?: number;
    uniqueTripsCount?: number;
    tripSummary?: { tripNumber: string; count: number; latestAt: string }[];
    recentLogs: VerificationLog[];
  };
  allLogs: VerificationLog[];
  allLists: EmployeeList[];
  currentAdmin: AdminUser;
  onRefresh: () => void;
  onOpenUpload: () => void;
  onNavigateTab: (tab: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  stats,
  allLogs,
  allLists,
  currentAdmin,
  onRefresh,
  onOpenUpload,
  onNavigateTab,
}) => {
  const {
    activeList,
    activeEmployeesCount,
    totalVerifications,
    authorizedCount,
    notAuthorizedCount,
    confirmedBoardingCount = 0,
    uniqueTripsCount = 0,
    tripSummary = [],
    recentLogs,
  } = stats;

  const [listToDelete, setListToDelete] = useState<EmployeeList | null>(null);
  const [isDeletingList, setIsDeletingList] = useState(false);

  const todayRiyadh = getTodayISODate();
  const listAnalysis = useMemo(
    () => analyzeListsStatus(allLists, todayRiyadh),
    [allLists, todayRiyadh]
  );
  const duplicateLists = useMemo(
    () => allLists.filter((l) => listAnalysis.duplicateIds.has(l.id)),
    [allLists, listAnalysis]
  );

  const handleConfirmDeleteList = async () => {
    if (!listToDelete) return;
    setIsDeletingList(true);
    try {
      await deleteEmployeeList(listToDelete.id, currentAdmin.name);
      setListToDelete(null);
      onRefresh();
    } catch (err) {
      console.error('Dashboard quick delete error:', err);
    } finally {
      setIsDeletingList(false);
    }
  };

  const [quickQuery, setQuickQuery] = useState('');
  const [quickTripFilter, setQuickTripFilter] = useState('ALL');

  const authPercent = totalVerifications > 0
    ? Math.round((authorizedCount / totalVerifications) * 100)
    : 0;

  // When searching or filtering on the dashboard, search across ALL logs; otherwise show recent 10
  const displayedLogs = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    const hasFilter = Boolean(q) || quickTripFilter !== 'ALL';
    const source = hasFilter ? allLogs : recentLogs;
    return source
      .filter((log) => {
        const matchesQuery =
          !q ||
          (log.employeeNumber && log.employeeNumber.toLowerCase().includes(q)) ||
          (log.nationalId && log.nationalId.toLowerCase().includes(q)) ||
          (log.tripNumber && log.tripNumber.toLowerCase().includes(q)) ||
          (log.employeeName && log.employeeName.toLowerCase().includes(q));
        const matchesTrip =
          quickTripFilter === 'ALL' ||
          (log.tripNumber && log.tripNumber.trim().toUpperCase() === quickTripFilter.toUpperCase());
        return matchesQuery && matchesTrip;
      })
      .slice(0, hasFilter ? 50 : 10);
  }, [allLogs, recentLogs, quickQuery, quickTripFilter]);

  return (
    <div className="space-y-6">
      {/* Prominent Top Warning Banners: Expired & Duplicate Lists */}
      {listAnalysis.expiredLists.length > 0 && (
        <div
          id="dashboard-expired-lists-alert"
          role="alert"
          className="p-4 sm:p-5 rounded-2xl bg-[#FEF3F2] border-2 border-[#FDA29B] text-[#800A1D] shadow-sm space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#C8102E] text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#5F0715]">
                  تنبيه: توجد {listAnalysis.expiredLists.length} قائمة منتهية ومغلقة لم تُحذف بعد
                </h3>
                <p className="text-xs text-[#800A1D] mt-0.5 leading-relaxed">
                  أُغلقت هذه القوائم تلقائياً بتوقيت الرياض ({todayRiyadh}) ولا تُستخدم للتحقق. يمكنك حذفها مباشرة دون التأثير على سجل التقارير.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('lists')}
              className="text-xs font-black text-[#C8102E] hover:underline self-start sm:self-center cursor-pointer"
            >
              إدارة القوائم ←
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {listAnalysis.expiredLists.map((list) => (
              <div
                key={list.id}
                className="flex items-center gap-2 bg-white border border-[#FDA29B] rounded-xl px-3 py-2 text-xs"
              >
                <span className="font-black text-[#002B49]">{list.title}</span>
                {list.endDate && (
                  <span className="font-mono text-[10.5px] text-rose-700 dir-ltr">
                    انتهت: {list.endDate}
                  </span>
                )}
                {canDeleteLists(currentAdmin) && (
                  <button
                    type="button"
                    onClick={() => setListToDelete(list)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C8102E] hover:bg-[#9B0B23] text-white font-bold text-[11px] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {duplicateLists.length > 0 && (
        <div
          id="dashboard-duplicate-lists-alert"
          role="alert"
          className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 shadow-sm space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Copy className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-amber-950">
                  تنبيه تكرار: تم رصد {duplicateLists.length} قوائم مكررة لنفس الفترة الزمنية
                </h3>
                <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                  يُرجى مراجعة القوائم المتداخلة وإزالة النسخة المكررة (حذف القائمة لا يؤثر على التقارير). القوائم السنوية السارية لا تُحتسب كمكررة مع الشهرية.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('lists')}
              className="text-xs font-black text-amber-900 hover:underline self-start sm:self-center cursor-pointer"
            >
              مراجعة القوائم ←
            </button>
          </div>

          <div className="space-y-1.5">
            {duplicateLists.map((list) => (
              <div
                key={list.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-amber-300 rounded-xl px-3.5 py-2 text-xs"
              >
                <div>
                  <span className="font-black text-[#002B49]">{list.title}</span>
                  {list.startDate && list.endDate && (
                    <span className="mr-2 font-mono text-[11px] text-amber-800 dir-ltr">
                      ({list.startDate} → {list.endDate})
                    </span>
                  )}
                  {(listAnalysis.duplicateReasonsById[list.id] || [])[0] && (
                    <div className="text-[10.5px] text-amber-800 mt-0.5">
                      • {listAnalysis.duplicateReasonsById[list.id][0]}
                    </div>
                  )}
                </div>
                {canDeleteLists(currentAdmin) && (
                  <button
                    type="button"
                    onClick={() => setListToDelete(list)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>حذف المكررة</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Banner / Welcome with SAR Colors */}
      <div className="bg-gradient-to-r from-[#002B49] to-[#001D33] rounded-3xl p-6 sm:p-7 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b-4 border-[#008269]">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#008269]/30 text-[#A0D1C7] text-xs font-bold mb-2.5 border border-[#008269]/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>نظام أوامر إركاب الموظفين - سار (SAR) يعمل بصورة طبيعية</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            لوحة قيادة ومتابعة أوامر إركاب الموظفين
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
            متابعة القوائم المعتمدة لأوامر إركاب الموظفين وإحصائيات التحقق اللحظية لضمان دقة مطابقة الأرقام الوظيفية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={generateSampleExcelTemplate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#D0A85C]" />
            <span>تحميل نموذج Excel</span>
          </button>

          <button
            id="btn-dashboard-upload-list"
            onClick={onOpenUpload}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#008269] hover:bg-[#006854] text-white text-xs font-bold transition-all shadow-sm hover:shadow-md cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
            <span>رفع قائمة جديدة</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Employees in active list */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold text-[#002B49]">موظفو القائمة النشطة</span>
            <div className="w-9 h-9 rounded-xl bg-[#008269]/10 text-[#008269] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#002B49] font-mono">
            {activeEmployeesCount.toLocaleString('ar-SA')}
          </div>
          <div className="mt-2 text-xs text-slate-500 flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-[#008269]" />
            <span className="font-bold text-[#008269] truncate">
              {activeList ? activeList.title : 'لا توجد قائمة نشطة'}
            </span>
          </div>
        </div>

        {/* Metric 2: Total verifications */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold text-[#002B49]">إجمالي عمليات التحقق</span>
            <div className="w-9 h-9 rounded-xl bg-[#002B49]/10 text-[#002B49] flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#002B49] font-mono">
            {totalVerifications.toLocaleString('ar-SA')}
          </div>
          <div className="mt-2 text-xs text-slate-500">
            سجل التدقيق والمطابقة الشامل
          </div>
        </div>

        {/* Metric 3: Authorized count */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold text-[#002B49]">مصرح لهم بالصعود</span>
            <div className="w-9 h-9 rounded-xl bg-[#008269]/10 text-[#008269] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-[#008269] font-mono">
            {authorizedCount.toLocaleString('ar-SA')}
          </div>
          <div className="mt-2 text-xs font-bold text-[#008269] flex items-center gap-1">
            <span>نسبة المطابقة: {authPercent}%</span>
          </div>
        </div>

        {/* Metric 4: Not authorized count */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-bold text-[#002B49]">ليس لديهم أمر إركاب</span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-800 font-mono">
            {notAuthorizedCount.toLocaleString('ar-SA')}
          </div>
          <div className="mt-2 text-xs font-semibold text-rose-700">
            أرقام غير مسجلة في القائمة المعتمدة
          </div>
        </div>
      </div>

      {/* Quick Trip Passenger Summary Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-[#002B49] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#008269]" />
              <span>إحصائية الركاب المؤكدين لكل رقم رحلة</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              إجمالي الركاب المؤكدين ببيانات الهوية والرحلة:{' '}
              <strong className="font-mono text-[#008269]">{confirmedBoardingCount.toLocaleString('ar-SA')}</strong> راكب عبر{' '}
              <strong className="font-mono text-[#002B49]">{uniqueTripsCount.toLocaleString('ar-SA')}</strong> رحلة
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('reports')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#008269]/10 hover:bg-[#008269]/20 text-[#008269] text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <span>فتح قسم التقارير الكامل</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {tripSummary.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-400">
            لم يتم تسجيل بيانات هوية ورحلة لأي راكب بعد. ستظهر إحصائيات الرحلات هنا تلقائياً فور تأكيد أول راكب.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 mt-4">
            {tripSummary.slice(0, 12).map((trip) => {
              const isSelected = quickTripFilter.toUpperCase() === trip.tripNumber.toUpperCase();
              return (
                <button
                  key={trip.tripNumber}
                  type="button"
                  onClick={() => setQuickTripFilter(isSelected ? 'ALL' : trip.tripNumber)}
                  className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#008269] text-white border-[#008269] shadow-sm'
                      : 'bg-[#F4F7F9] hover:bg-[#E8F8F4] border-slate-200 hover:border-[#8EDECB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-100' : 'text-slate-500'}`}>
                      رقم الرحلة
                    </span>
                    <Ticket className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-[#008269]'}`} />
                  </div>
                  <div className={`font-mono font-black text-sm dir-ltr text-right truncate ${isSelected ? 'text-white' : 'text-[#002B49]'}`}>
                    {trip.tripNumber}
                  </div>
                  <div className={`text-[11px] font-bold mt-1 ${isSelected ? 'text-emerald-50' : 'text-[#008269]'}`}>
                    {trip.count.toLocaleString('ar-SA')} {trip.count === 1 ? 'راكب مؤكد' : 'ركاب مؤكدين'}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active List Card Info */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
          <div>
            <h3 className="text-base font-black text-[#002B49] flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#008269]" />
              <span>تفاصيل القائمة المعتمدة والنشطة حالياً في سار (SAR)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              هذه هي القائمة المعتمدة رسمياً لعمليات فحص تصاريح السفر للموظفين في الوقت الفعلي
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#008269]/15 text-[#008269] font-bold text-xs border border-[#008269]/30">
              <span className="w-2 h-2 rounded-full bg-[#008269] animate-pulse" />
              <span>نشطة ومعتمدة</span>
            </span>
            <button
              onClick={() => onNavigateTab('lists')}
              className="text-xs font-bold text-[#008269] hover:text-[#005544] flex items-center gap-1 cursor-pointer"
            >
              <span>جميع القوائم</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {listAnalysis.activeLists.length > 0 || listAnalysis.upcomingLists.length > 0 ? (
          <div className="space-y-3 mt-4">
            {[...listAnalysis.activeLists, ...listAnalysis.upcomingLists].map((l) => {
              const st = listAnalysis.stateById[l.id];
              const isDup = listAnalysis.duplicateIds.has(l.id);
              return (
                <div
                  key={l.id}
                  className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    isDup
                      ? 'bg-amber-50/70 border-amber-300'
                      : st === 'upcoming'
                      ? 'bg-blue-50/60 border-blue-200'
                      : 'bg-[#F4F7F9] border-slate-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black text-[#002B49]">{l.title}</span>
                      {st === 'active' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#008269]/15 text-[#008269] font-black text-[10.5px] border border-[#008269]/30">
                          سارية (Active)
                        </span>
                      )}
                      {st === 'upcoming' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-black text-[10.5px] border border-blue-200">
                          قادمة (Upcoming)
                        </span>
                      )}
                      {isDup && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black text-[10.5px] border border-amber-400">
                          مكررة (Duplicate)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span className="font-bold text-[#002B49]">{getPeriodTypeLabelAr(l.periodType)}</span>
                      {isValidISODateString(l.startDate) && isValidISODateString(l.endDate) && (
                        <span className="font-mono font-bold text-[#008269] dir-ltr">
                          {l.startDate} → {l.endDate}
                        </span>
                      )}
                      <span>اعتماد: {formatArabicDateTime(l.approvedAt || l.uploadedAt)}</span>
                      <span>الموظفون: <strong className="font-mono">{l.totalRecords.toLocaleString('ar-SA')}</strong></span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isDup && canDeleteLists(currentAdmin) && (
                      <button
                        type="button"
                        onClick={() => setListToDelete(l)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>حذف المكررة</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-6 text-center text-slate-500 text-xs">
            {activeList
              ? activeList.title
              : 'لا توجد قوائم سارية حالياً. يرجى رفع قائمة جديدة وتحديد فترة صلاحيتها.'}
          </div>
        )}
      </div>

      {/* Recent Verification Logs with Quick Search & Trip Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-[#002B49] flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-700" />
              <span>آخر عمليات التحقق وتأكيد الإركاب</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              تحديث فوري مع إمكانية البحث السريع بالرقم الوظيفي أو رقم الهوية أو رقم الرحلة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[210px]">
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="بحث برقم الرحلة، الهوية، أو الرقم الوظيفي..."
                className="w-full h-9 px-3 pr-8 text-xs bg-[#F4F7F9] border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008269]/20 focus:border-[#008269]"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            {tripSummary.length > 0 && (
              <select
                value={quickTripFilter}
                onChange={(e) => setQuickTripFilter(e.target.value)}
                className="h-9 px-3 text-xs bg-[#F4F7F9] border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:border-[#008269] font-medium text-slate-700 cursor-pointer"
              >
                <option value="ALL">جميع الرحلات</option>
                {tripSummary.map((t) => (
                  <option key={t.tripNumber} value={t.tripNumber}>
                    رحلة {t.tripNumber} ({t.count})
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => onNavigateTab('logs')}
              className="text-xs font-bold text-[#008269] hover:text-[#005544] flex items-center gap-1 cursor-pointer px-2"
            >
              <span>عرض السجل الكامل</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 font-bold bg-[#F4F7F9]">
                <th className="py-3 px-3">الرقم الوظيفي</th>
                <th className="py-3 px-3">اسم الموظف</th>
                <th className="py-3 px-3">رقم بطاقة الأحوال</th>
                <th className="py-3 px-3">رقم الرحلة</th>
                <th className="py-3 px-3">النتيجة</th>
                <th className="py-3 px-3">تاريخ ووقت التحقق</th>
                <th className="py-3 px-3">الجهاز / المتصفح</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    {quickQuery || quickTripFilter !== 'ALL'
                      ? 'لا توجد سجلات تطابق عبارة البحث أو رقم الرحلة المحدد'
                      : 'لا توجد عمليات استعلام مسجلة حتى الآن'}
                  </td>
                </tr>
              ) : (
                displayedLogs.map((log) => {
                  const dev = parseUserAgentString(log.userAgent);
                  const effectiveDevType = log.deviceType || dev.deviceType;
                  const effectiveBrowser = log.browserName || dev.browserName;

                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#002B49] text-sm dir-ltr text-right">
                        {log.employeeNumber}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-800">
                        {log.employeeName || '-'}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-[#002B49] dir-ltr text-right whitespace-nowrap">
                        {log.nationalId ? (
                          <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 text-[11px]">
                            <CreditCard className="w-3 h-3 text-[#008269]" />
                            <span>{log.nationalId}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal font-sans">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                        {log.tripNumber ? (
                          <span className="inline-flex items-center gap-1 bg-[#E8F8F4] text-[#005443] px-2 py-0.5 rounded-md border border-[#8EDECB] text-[11px] dir-ltr">
                            <Ticket className="w-3 h-3 text-[#008269]" />
                            <span>{log.tripNumber}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal font-sans">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {log.result === 'AUTHORIZED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#008269]/15 text-[#008269] font-black text-[11px] border border-[#008269]/30">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#008269]" />
                            <span>مصرح له الصعود بأمر إركاب</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 font-bold text-[11px] border border-rose-300">
                            <XCircle className="w-3.5 h-3.5 text-rose-700" />
                            <span>ليس لديه أمر إركاب موظف</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-medium whitespace-nowrap">
                        {formatArabicDateTime(log.checkedAt)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5" title={dev.summaryLabelAr}>
                          {effectiveDevType === 'mobile' ? (
                            <Smartphone className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          ) : effectiveDevType === 'tablet' ? (
                            <Tablet className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          ) : (
                            <Monitor className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          )}
                          <span className="text-[11px] font-semibold text-slate-700">
                            {effectiveBrowser}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Delete Confirm Modal for Expired / Duplicate Lists */}
      <DeleteConfirmModal
        isOpen={Boolean(listToDelete)}
        list={listToDelete}
        onClose={() => {
          if (!isDeletingList) setListToDelete(null);
        }}
        onConfirm={handleConfirmDeleteList}
        isLoading={isDeletingList}
      />
    </div>
  );
};
