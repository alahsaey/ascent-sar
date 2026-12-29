import React, { useState } from 'react';
import {
  FileSpreadsheet,
  CheckCircle2,
  Archive,
  Check,
  Plus,
  Calendar,
  Users,
  Clock,
  ShieldCheck,
  Search,
  AlertCircle,
  Trash2,
  TrainTrack,
  CheckCheck,
  Eye,
  Sparkles,
  AlertTriangle,
  Lock,
  Copy,
  Edit3,
  X
} from 'lucide-react';
import { EmployeeList, AdminUser, ListPeriodType } from '../../types';
import { formatArabicDateTime, getTodayISODate } from '../../utils/date';
import {
  analyzeListsStatus,
  findUploadDuplicateConflicts,
  formatListPeriodShortAr,
  getMonthDateRange,
  getPeriodTypeLabelAr,
  getYearDateRange,
  isValidISODateString
} from '../../utils/listValidity';
import {
  approveEmployeeList,
  archiveEmployeeList,
  deleteEmployeeList,
  clearAllEmployeeLists,
  updateEmployeeListPeriod
} from '../../services/db';
import { canApproveLists, canDeleteLists, canUploadLists } from '../../services/auth';
import { DeleteConfirmModal } from './DeleteConfirmModal';
import { ListRecordsModal } from './ListRecordsModal';

interface ListsManagementProps {
  lists: EmployeeList[];
  onOpenUpload: () => void;
  onRefresh: () => void;
  currentAdmin: AdminUser;
}

export const ListsManagement: React.FC<ListsManagementProps> = ({
  lists,
  onOpenUpload,
  onRefresh,
  currentAdmin,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'upcoming' | 'expired' | 'duplicate' | 'archived'>('ALL');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedListToDelete, setSelectedListToDelete] = useState<EmployeeList | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isClearAllModalOpen, setIsClearAllModalOpen] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);
  const [errorNotification, setErrorNotification] = useState<string | null>(null);

  // List records inspection modal
  const [selectedListToInspect, setSelectedListToInspect] = useState<EmployeeList | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);

  // Edit Period Modal state
  const [editingPeriodList, setEditingPeriodList] = useState<EmployeeList | null>(null);
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editPeriodType, setEditPeriodType] = useState<ListPeriodType>('monthly');
  const [editPeriodError, setEditPeriodError] = useState<string | null>(null);
  const [savingPeriod, setSavingPeriod] = useState(false);

  const todayRiyadh = getTodayISODate();
  const analysis = analyzeListsStatus(lists, todayRiyadh);

  const showNotification = (msg: string) => {
    setErrorNotification(null);
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 4500);
  };

  const showError = (msg: string) => {
    setErrorNotification(msg);
    setTimeout(() => {
      setErrorNotification(null);
    }, 6000);
  };

  const handleApprove = async (listId: string) => {
    setActionLoading(listId);
    try {
      await approveEmployeeList(listId, currentAdmin.name, false);
      showNotification('تم اعتماد وتفعيل القائمة بنجاح.');
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'حدث خطأ أثناء الاعتماد');
    } finally {
      setActionLoading(null);
    }
  };

  const handleArchive = async (listId: string) => {
    setActionLoading(listId);
    try {
      await archiveEmployeeList(listId, currentAdmin.name);
      showNotification('تمت أرشفة القائمة بنجاح (سجلات التقارير محفوظة).');
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'حدث خطأ أثناء الأرشفة');
    } finally {
      setActionLoading(null);
    }
  };

  const openEditPeriodDialog = (list: EmployeeList) => {
    const defMonth = getMonthDateRange(todayRiyadh, 0);
    setEditingPeriodList(list);
    setEditStartDate(isValidISODateString(list.startDate) ? list.startDate : defMonth.startDate);
    setEditEndDate(isValidISODateString(list.endDate) ? list.endDate : defMonth.endDate);
    setEditPeriodType(list.periodType || 'monthly');
    setEditPeriodError(null);
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPeriodList) return;
    if (!isValidISODateString(editStartDate) || !isValidISODateString(editEndDate)) {
      setEditPeriodError('يرجى إدخال تاريخ بداية ونهاية صالحين.');
      return;
    }
    if (editEndDate < editStartDate) {
      setEditPeriodError('تاريخ نهاية الصلاحية يجب أن يكون بعد أو مساوياً لتاريخ البداية.');
      return;
    }

    setSavingPeriod(true);
    setEditPeriodError(null);
    try {
      await updateEmployeeListPeriod(
        editingPeriodList.id,
        { startDate: editStartDate, endDate: editEndDate, periodType: editPeriodType },
        currentAdmin.name
      );
      showNotification(`تم تحديث فترة صلاحية القائمة "${editingPeriodList.title}" بنجاح.`);
      setEditingPeriodList(null);
      onRefresh();
    } catch (err: any) {
      setEditPeriodError(err.message || 'تعذر تحديث فترة الصلاحية');
    } finally {
      setSavingPeriod(false);
    }
  };

  const openDeleteDialog = (list: EmployeeList) => {
    setSelectedListToDelete(list);
    setIsDeleteModalOpen(true);
  };

  const openInspectModal = (list: EmployeeList) => {
    setSelectedListToInspect(list);
    setIsInspectModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedListToDelete) return;

    setIsDeleting(true);
    try {
      await deleteEmployeeList(selectedListToDelete.id, currentAdmin.name);
      setIsDeleteModalOpen(false);
      setSelectedListToDelete(null);
      showNotification(`تم حذف القائمة "${selectedListToDelete.title}" وتطهير سجلاتها مع الإبقاء الكامل على التقارير.`);
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'حدث خطأ أثناء حذف القائمة');
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmClearAll = async () => {
    setIsClearingAll(true);
    try {
      await clearAllEmployeeLists(currentAdmin.name);
      setIsClearAllModalOpen(false);
      showNotification('تم تطهير وحذف كافة القوائم وسجلات الموظفين بالكامل (سجلات الإركاب والتقارير محفوظة).');
      onRefresh();
    } catch (err: any) {
      showError(err.message || 'حدث خطأ أثناء تطهير القوائم');
    } finally {
      setIsClearingAll(false);
    }
  };

  const filteredLists = lists.filter((l) => {
    const matchesSearch =
      l.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.startDate && l.startDate.includes(searchTerm)) ||
      (l.endDate && l.endDate.includes(searchTerm));

    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'duplicate') return analysis.duplicateIds.has(l.id);
    return analysis.stateById[l.id] === statusFilter;
  });

  const activeListsCount = analysis.activeLists.length;
  const totalEmployeesAcrossLists = lists.reduce((sum, l) => sum + (l.totalRecords || 0), 0);
  const duplicateLists = lists.filter((l) => analysis.duplicateIds.has(l.id));
  const editConflicts =
    editingPeriodList && isValidISODateString(editStartDate) && isValidISODateString(editEndDate) && editEndDate >= editStartDate
      ? findUploadDuplicateConflicts(
          { startDate: editStartDate, endDate: editEndDate, periodType: editPeriodType },
          lists,
          editingPeriodList.id,
          todayRiyadh
        )
      : [];

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="p-4 rounded-xl bg-[#008269] text-white text-xs sm:text-sm font-bold shadow-md flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            <CheckCheck className="w-5 h-5 text-emerald-200 shrink-0" />
            <span>{notification}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-white/80 hover:text-white text-xs underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Error Toast */}
      {errorNotification && (
        <div role="alert" className="p-4 rounded-xl bg-rose-700 text-white text-xs sm:text-sm font-bold shadow-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-200 shrink-0" />
            <span>{errorNotification}</span>
          </div>
          <button
            onClick={() => setErrorNotification(null)}
            className="text-white/80 hover:text-white text-xs underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Prominent Warning Banner: Expired & Locked Lists */}
      {analysis.expiredLists.length > 0 && (
        <div
          id="lists-expired-warning-banner"
          className="p-4 sm:p-5 rounded-2xl bg-[#FEF3F2] border-2 border-[#FDA29B] text-[#800A1D] shadow-xs space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C8102E] text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#5F0715]">
                تنبيه: توجد {analysis.expiredLists.length} قائمة منتهية ومغلقة تلقائياً
              </h3>
              <p className="text-xs text-[#800A1D] mt-0.5 leading-relaxed">
                لا تُستخدم هذه القوائم في التحقق للموظفين بتوقيت الرياض ({todayRiyadh}). يُرجى حذفها أو أرشفتها — مع بقاء كافة سجلات الإركاب والتقارير محفوظة بالكامل.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {analysis.expiredLists.map((list) => (
              <div
                key={list.id}
                className="flex items-center gap-2 bg-white border border-[#FDA29B] rounded-xl px-3 py-2 text-xs"
              >
                <span className="font-black text-[#002B49]">{list.title}</span>
                {list.endDate && (
                  <span className="text-[10.5px] font-mono text-rose-700 dir-ltr">
                    (انتهت: {list.endDate})
                  </span>
                )}
                {canDeleteLists(currentAdmin) && (
                  <button
                    type="button"
                    onClick={() => openDeleteDialog(list)}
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

      {/* Prominent Warning Banner: Duplicate / Overlapping Lists */}
      {duplicateLists.length > 0 && (
        <div
          id="lists-duplicate-warning-banner"
          className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 shadow-xs space-y-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Copy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-amber-950">
                تحذير: تم رصد {duplicateLists.length} قوائم مكررة أو متداخلة لنفس الفترة
              </h3>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                يُرجى مراجعة القوائم المتطابقة/المتداخلة أدناه وحذف النسخة المكررة لمنع الالتباس (القوائم السنوية السارية لا تُعتبر مكررة مع القوائم الشهرية).
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {duplicateLists.map((list) => (
              <div
                key={list.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-amber-300 rounded-xl px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-black text-[#002B49] flex items-center gap-2 flex-wrap">
                    <span>{list.title}</span>
                    {list.startDate && list.endDate && (
                      <span className="font-mono text-[11px] text-amber-800 dir-ltr">
                        ({list.startDate} → {list.endDate})
                      </span>
                    )}
                  </div>
                  {(analysis.duplicateReasonsById[list.id] || []).map((reason, idx) => (
                    <div key={idx} className="text-[11px] text-amber-800 mt-0.5">
                      • {reason}
                    </div>
                  ))}
                </div>
                {canDeleteLists(currentAdmin) && (
                  <button
                    type="button"
                    onClick={() => openDeleteDialog(list)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف المكررة</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#008269] mb-1">
            <TrainTrack className="w-4 h-4" />
            <span>الشركة السعودية للخطوط الحديدية (سار) - إدارة القوائم المتعددة</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#002B49] flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#008269]" />
            <span>إدارة قوائم المصرح لهم بالصعود بأوامر إركاب</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            يمكنك رفع قوائم متعددة لمختلف الإدارات والقطاعات (سائقو القطارات، طواقم الركاب، التشغيل)، واعتمادها وتفعيلها فوراً أو حذفها في حال عدم الرغبة فيها.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {lists.length > 0 && canDeleteLists(currentAdmin) && (
            <button
              onClick={() => setIsClearAllModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 text-rose-700 bg-rose-50/70 hover:bg-rose-100 text-xs font-bold transition-all cursor-pointer"
              title="تطهير وحذف كافة القوائم وسجلات الموظفين المخزنة"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>تطهير وحذف كافة القوائم</span>
            </button>
          )}

          {canUploadLists(currentAdmin) && (
            <button
              onClick={onOpenUpload}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#008269] hover:bg-[#006854] text-white text-xs sm:text-sm font-bold transition-all shadow-sm hover:shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>رفع قائمة جديدة (.xlsx / .csv)</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#008269]/10 text-[#008269] flex items-center justify-center font-black">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500 font-bold">القوائم النشطة المعتمدة</div>
            <div className="text-lg font-black text-[#002B49]">{activeListsCount} قوائم نشطة</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#002B49]/10 text-[#002B49] flex items-center justify-center font-black">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500 font-bold">إجمالي الموظفين المسجلين</div>
            <div className="text-lg font-black text-[#002B49]">{totalEmployeesAcrossLists.toLocaleString('ar-SA')} موظف</div>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#D0A85C]/15 text-[#9A7328] flex items-center justify-center font-black">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500 font-bold">إجمالي القوائم بالنظام</div>
            <div className="text-lg font-black text-[#002B49]">{lists.length} قائمة</div>
          </div>
        </div>
      </div>

      {/* Search and Status Filter Chips */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="relative">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="البحث في القوائم باسم الملف أو العنوان أو التاريخ (YYYY-MM-DD)..."
            className="w-full h-11 px-3 pr-10 text-xs bg-[#F4F7F9] border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#008269]/20 focus:border-[#008269] transition-all"
          />
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {[
            { id: 'ALL', label: `الكل (${lists.length})` },
            { id: 'active', label: `سارية (${analysis.activeLists.length})` },
            { id: 'upcoming', label: `قادمة (${analysis.upcomingLists.length})` },
            { id: 'expired', label: `منتهية ومغلقة (${analysis.expiredLists.length})` },
            { id: 'duplicate', label: `مكررة (${duplicateLists.length})` },
            { id: 'archived', label: `مؤرشفة (${analysis.archivedLists.length})` },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setStatusFilter(chip.id as any)}
              className={`px-3 py-1.5 rounded-full font-bold border transition-all cursor-pointer ${
                statusFilter === chip.id
                  ? 'bg-[#002B49] text-white border-[#002B49]'
                  : chip.id === 'expired' && analysis.expiredLists.length > 0
                  ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                  : chip.id === 'duplicate' && duplicateLists.length > 0
                  ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  : 'bg-[#F4F7F9] text-slate-700 border-slate-200 hover:border-[#008269]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lists Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-[#F4F7F9] border-b border-slate-200 text-[#002B49] font-bold">
                <th className="py-3.5 px-4">القائمة</th>
                <th className="py-3.5 px-4">فترة الصلاحية والنوع</th>
                <th className="py-3.5 px-4 text-center">عدد الموظفين</th>
                <th className="py-3.5 px-4">الحالة</th>
                <th className="py-3.5 px-4">المعتمد / القائم بالرفع</th>
                <th className="py-3.5 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lists.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3 border border-slate-200">
                        <FileSpreadsheet className="w-7 h-7" />
                      </div>
                      <h4 className="text-sm font-bold text-[#002B49] mb-1">لا توجد قوائم مرفوعة حالياً</h4>
                      <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                        النظام يعتمد حصرياً على القوائم المرفوعة والمعتمدة من قبل أصحاب الصلاحية. لم يتم رفع أي قوائم حتى الآن.
                      </p>
                      {canUploadLists(currentAdmin) && (
                        <button
                          onClick={onOpenUpload}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#008269] hover:bg-[#006854] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>رفع أول قائمة أوامر إركاب</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : filteredLists.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    لا توجد قوائم تطابق معايير البحث
                  </td>
                </tr>
              ) : (
                filteredLists.map((list) => {
                  const isActive = list.status === 'active';
                  const isArchived = list.status === 'archived';
                  const validityState = analysis.stateById[list.id];
                  const isDuplicate = analysis.duplicateIds.has(list.id);
                  const dupReasons = analysis.duplicateReasonsById[list.id] || [];

                  return (
                    <tr
                      key={list.id}
                      className={`hover:bg-[#F4F7F9]/80 transition-colors ${
                        validityState === 'expired'
                          ? 'bg-rose-50/40'
                          : isDuplicate
                          ? 'bg-amber-50/40'
                          : validityState === 'active'
                          ? 'bg-[#008269]/5'
                          : validityState === 'upcoming'
                          ? 'bg-blue-50/40'
                          : ''
                      }`}
                    >
                      <td className="py-4 px-4">
                        <div className="font-black text-[#002B49] text-sm flex items-center gap-1.5 flex-wrap">
                          <span>{list.title}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
                            #{list.versionNumber}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5 dir-ltr text-right">
                          {list.fileName}
                        </div>
                        {isDuplicate && dupReasons.length > 0 && (
                          <div className="text-[10.5px] font-bold text-amber-800 mt-1">
                            ⚠ {dupReasons[0]}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        {isValidISODateString(list.startDate) && isValidISODateString(list.endDate) ? (
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[#002B49] font-bold text-[10.5px]">
                              <Calendar className="w-3 h-3 text-[#008269]" />
                              <span>{getPeriodTypeLabelAr(list.periodType)}</span>
                            </div>
                            <div className="font-mono font-bold text-xs text-[#002B49] dir-ltr text-right">
                              {list.startDate} → {list.endDate}
                            </div>
                            <div className="text-[10.5px] text-slate-500">
                              {formatListPeriodShortAr(list)}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10.5px] font-bold border border-slate-200">
                              مفتوحة (بدون تاريخ)
                            </span>
                            <div className="text-[10.5px] text-slate-400">
                              رفع: {formatArabicDateTime(list.uploadedAt)}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-center font-mono font-black text-[#002B49] text-sm">
                        {list.totalRecords.toLocaleString('ar-SA')}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {validityState === 'active' && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#008269]/15 text-[#008269] font-black text-[11px] border border-[#008269]/30">
                              <span className="w-2 h-2 rounded-full bg-[#008269] animate-pulse" />
                              <span>سارية (Active)</span>
                            </span>
                          )}
                          {validityState === 'upcoming' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-black text-[11px] border border-blue-200">
                              <Clock className="w-3 h-3 text-blue-600" />
                              <span>قادمة (Upcoming)</span>
                            </span>
                          )}
                          {validityState === 'expired' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-900 font-black text-[11px] border border-rose-300">
                              <Lock className="w-3 h-3 text-rose-700" />
                              <span>منتهية ومغلقة (Expired/Locked)</span>
                            </span>
                          )}
                          {isArchived && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-semibold text-[11px] border border-slate-200">
                              <Archive className="w-3 h-3 text-slate-400" />
                              <span>مؤرشفة (Archived)</span>
                            </span>
                          )}
                          {validityState === 'draft' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] border border-slate-200">
                              <span>
                                {list.status === 'approved'
                                  ? 'معتمدة (غير مفعّلة)'
                                  : list.status === 'validated'
                                  ? 'تم التحقق (Validated)'
                                  : 'مرفوعة (Uploaded)'}
                              </span>
                            </span>
                          )}

                          {isDuplicate && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black text-[10.5px] border border-amber-400">
                              <AlertTriangle className="w-3 h-3 text-amber-700" />
                              <span>مكررة (Duplicate)</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4 text-slate-700 text-xs">
                        <div className="font-semibold text-[#002B49]">{list.approvedBy || list.uploadedBy}</div>
                        {list.approvedAt && (
                          <div className="text-[10px] text-slate-400">
                            اعتماد: {formatArabicDateTime(list.approvedAt)}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {/* Inspect Records Button */}
                          <button
                            onClick={() => openInspectModal(list)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-colors cursor-pointer"
                            title="استعراض موظفي القائمة والمسارات"
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600" />
                            <span>استعراض</span>
                          </button>

                          {/* Edit Period Button */}
                          {canApproveLists(currentAdmin) && !isArchived && (
                            <button
                              type="button"
                              onClick={() => openEditPeriodDialog(list)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-[#002B49] font-bold text-xs border border-slate-300 transition-colors cursor-pointer"
                              title="تعديل فترة صلاحية القائمة (من / إلى)"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#008269]" />
                              <span>الفترة</span>
                            </button>
                          )}

                          {!isActive && canApproveLists(currentAdmin) && (
                            <button
                              onClick={() => handleApprove(list.id)}
                              disabled={actionLoading === list.id}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#008269] hover:bg-[#006854] text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-50 shadow-2xs"
                              title="اعتماد هذه القائمة وتفعيلها للجمهور فوراً"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>اعتماد وتفعيل</span>
                            </button>
                          )}

                          {isActive && canApproveLists(currentAdmin) && (
                            <button
                              onClick={() => handleArchive(list.id)}
                              disabled={actionLoading === list.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs border border-slate-200 transition-colors cursor-pointer"
                              title="أرشفة القائمة يدوياً"
                            >
                              <Archive className="w-3.5 h-3.5 text-slate-500" />
                              <span>أرشفة</span>
                            </button>
                          )}

                          {canDeleteLists(currentAdmin) && (
                            <button
                              onClick={() => openDeleteDialog(list)}
                              disabled={actionLoading === list.id}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer disabled:opacity-50 ${
                                validityState === 'expired' || isDuplicate
                                  ? 'bg-[#C8102E] hover:bg-[#9B0B23] text-white border-[#C8102E]'
                                  : 'bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-900 border-rose-200'
                              }`}
                              title="حذف القائمة نهائياً مع الاحتفاظ بسجلات التقارير"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          )}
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

      {/* List Records Inspect Modal */}
      <ListRecordsModal
        isOpen={isInspectModalOpen}
        list={selectedListToInspect}
        onClose={() => {
          setIsInspectModalOpen(false);
          setSelectedListToInspect(null);
        }}
        onApprove={handleApprove}
        onArchive={handleArchive}
        onDelete={openDeleteDialog}
        currentAdmin={currentAdmin}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        list={selectedListToDelete}
        onClose={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            setSelectedListToDelete(null);
          }
        }}
        onConfirm={confirmDelete}
        isLoading={isDeleting}
      />

      {/* Clear All Confirmation Modal */}
      {isClearAllModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#002B49]/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#002B49]">تطهير وحذف كافة القوائم؟</h3>
                <p className="text-xs text-slate-500">عملية نهائية لتفريغ الذاكرة والتخزين بالكامل</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 mb-6 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              سيتم حذف جميع القوائم الحالية ({lists.length} قائمة) ومسح كافة سجلات الموظفين المرتبطة بها فوراً وبشكل دائم. لن يتمكن أي موظف من التحقق حتى يتم رفع قائمة جديدة معتمدة.
            </p>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isClearingAll}
                onClick={() => setIsClearAllModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isClearingAll}
                onClick={confirmClearAll}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isClearingAll ? 'جاري التطهير...' : 'تأكيد الحذف والتطهير الفوري'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Validity Period Modal */}
      {editingPeriodList && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#002B49]/70 backdrop-blur-xs animate-in fade-in duration-150">
          <form
            onSubmit={handleSavePeriod}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-[#002B49]">تعديل فترة صلاحية القائمة</h3>
                <p className="text-xs text-slate-500 mt-0.5">{editingPeriodList.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingPeriodList(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editPeriodError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                {editPeriodError}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                { ...getMonthDateRange(todayRiyadh, 0), type: 'monthly' as ListPeriodType },
                { ...getMonthDateRange(todayRiyadh, 1), type: 'monthly' as ListPeriodType },
                { ...getYearDateRange(Number(todayRiyadh.slice(0, 4)) || 2026), type: 'annual' as ListPeriodType },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setEditPeriodType(preset.type);
                    setEditStartDate(preset.startDate);
                    setEditEndDate(preset.endDate);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F4F7F9] hover:bg-[#E8F8F4] text-[#002B49] border border-slate-300 font-bold cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['monthly', 'multi_month', 'annual'] as ListPeriodType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setEditPeriodType(t)}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${
                    editPeriodType === t
                      ? 'bg-[#002B49] text-white border-[#002B49]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {getPeriodTypeLabelAr(t)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#002B49] mb-1">تاريخ البداية (start_date)</label>
                <input
                  type="date"
                  value={editStartDate}
                  onChange={(e) => setEditStartDate(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F4F7F9] border border-slate-300 rounded-xl font-mono font-bold text-[#002B49]"
                />
              </div>
              <div>
                <label className="block font-bold text-[#002B49] mb-1">تاريخ النهاية (end_date)</label>
                <input
                  type="date"
                  value={editEndDate}
                  min={editStartDate || undefined}
                  onChange={(e) => setEditEndDate(e.target.value)}
                  className="w-full h-10 px-3 bg-[#F4F7F9] border border-slate-300 rounded-xl font-mono font-bold text-[#002B49]"
                />
              </div>
            </div>

            {editConflicts.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-400 text-amber-950 text-[11px] font-bold">
                تنبيه: هذه الفترة تتداخل مع ({editConflicts.map((c) => c.title).join('، ')}).
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingPeriodList(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingPeriod}
                className="px-5 py-2.5 rounded-xl bg-[#008269] hover:bg-[#006854] text-white text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {savingPeriod ? 'جاري الحفظ...' : 'حفظ فترة الصلاحية'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

