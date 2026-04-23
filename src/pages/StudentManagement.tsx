import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { 
  Plus, 
  Save, 
  Trash2, 
  Edit, 
  Copy, 
  RefreshCw,
  CheckCircle2,
  Calendar,
  CreditCard,
  User as UserIcon,
  X,
  Search,
  FileDown,
  ExternalLink,
  ChevronDown,
  Check,
  Eye,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { 
  Student, 
  Payment, 
  ClassItem, 
  PackageItem, 
  SRI_LANKAN_DISTRICTS 
} from '../types';
import { cn, copyToClipboard, formatDate, exportToExcel } from '../lib/utils';
import { useLocation, useNavigate } from 'react-router-dom';

const DURATIONS = [
  { label: '1 week', value: 7 },
  { label: '2 weeks', value: 14 },
  { label: '1 month', value: 30 },
  { label: '3 months', value: 90 },
  { label: '6 months', value: 180 },
  { label: '1 year', value: 365 }
];

export function StudentForm() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const leadData = state?.lead;
  const editStudent = state?.student;

  const [loading, setLoading] = useState(false);
  const [classTypes, setClassTypes] = useState<ClassItem[]>([]);
  const [packageTypes, setPackageTypes] = useState<PackageItem[]>([]);
  
  // Verification State
  const [verifyQuery, setVerifyQuery] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<{
    exists: boolean;
    student?: Student;
    lookupDone: boolean;
  }>({ exists: false, lookupDone: false });

  // Student Data
  const [studentData, setStudentData] = useState({
    pcaid: editStudent?.pcaid || '',
    name: editStudent?.name || leadData?.name || '',
    phone: editStudent?.phone || leadData?.phone || '',
    proper_batch: editStudent?.proper_batch || leadData?.proper_batch || '',
    joined_batch: editStudent?.joined_batch || leadData?.joined_batch || '',
    school: editStudent?.school || leadData?.school || '',
    district: editStudent?.district || leadData?.district || '',
    mail: editStudent?.mail || leadData?.mail || '',
    address: editStudent?.address || leadData?.address || '',
    asked_class_type: editStudent?.asked_class_type || leadData?.asked_class_type || '',
    asked_package_type: editStudent?.asked_package_type || leadData?.asked_package_type || ''
  });

  // Payment UI State (Temporary)
  const [tempPayments, setTempPayments] = useState<Partial<Payment>[]>([]);
  const [currentPayment, setCurrentPayment] = useState<Partial<Payment>>({
    type: 'class',
    payment: 0,
    paid_date: new Date().toISOString().split('T')[0],
    activation_date: new Date().toISOString().split('T')[0],
    duration: '1 month'
  });

  useEffect(() => {
    fetchItems();
    if (leadData?.phone) {
      checkExistingStudent(leadData.phone);
    }
  }, []);

  // Real-time duplicate verification
  useEffect(() => {
    const timer = setTimeout(() => {
      if (verifyQuery.trim().length > 3) {
        verifyStudent();
      } else {
        setVerificationStatus({ exists: false, lookupDone: false });
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [verifyQuery]);

  const verifyStudent = async () => {
    const query = verifyQuery.trim();
    if (!query) return;

    // Check by PCA ID or Phone
    const { data } = await supabase
      .from('student')
      .select('*')
      .or(`pcaid.eq.${query.toUpperCase()},phone.eq.${query}`)
      .maybeSingle();

    setVerificationStatus({
      exists: !!data,
      student: data as Student || undefined,
      lookupDone: true
    });
  };

  const checkExistingStudent = async (phone: string) => {
    const { data } = await supabase
      .from('student')
      .select('pcaid')
      .eq('phone', phone)
      .maybeSingle();
    
    if (data) {
      setStudentData(prev => ({ ...prev, pcaid: data.pcaid }));
      toast.info(`Existing Student found with ID: ${data.pcaid}`);
    }
  };

  const fetchItems = async () => {
    const { data: classes } = await supabase.from('class_item').select('*').order('class_type');
    const { data: packages } = await supabase.from('package_item').select('*').order('package_type');
    if (classes) setClassTypes(classes);
    if (packages) setPackageTypes(packages);
  };

  const calculateExpiry = (activationDate: string, durationLabel: string) => {
    const date = new Date(activationDate);
    const duration = DURATIONS.find(d => d.label === durationLabel)?.value || 30;
    date.setDate(date.getDate() + duration);
    return date.toISOString().split('T')[0];
  };

  const handleAddPayment = () => {
    if (currentPayment.type === 'class' && !currentPayment.class_type) {
      toast.error('Select a class type');
      return;
    }
    if (currentPayment.type === 'package' && !currentPayment.package_type) {
      toast.error('Select a package type');
      return;
    }

    const expiry = calculateExpiry(currentPayment.activation_date!, currentPayment.duration!);
    const newPayment = { ...currentPayment, expired_date: expiry, id: Math.random().toString(36).substr(2, 9) };
    setTempPayments([...tempPayments, newPayment]);
    
    // Reset current except dates maybe
    setCurrentPayment({
      ...currentPayment,
      class_type: '',
      package_type: '',
      payment: 0
    });
    
    toast.success('Added to payment list');
  };

  const handleGenerateID = () => {
    const random = Math.floor(1000 + Math.random() * 9000);
    setStudentData({ ...studentData, pcaid: `PCA-${random}` });
  };

  const handleSaveAll = async () => {
    if (!studentData.pcaid || !studentData.name) {
      toast.error('PCA ID and Name are required');
      return;
    }

    setLoading(true);
    try {
      // 1. Save Student
      const { error: studentError } = await supabase
        .from('student')
        .upsert({
          ...studentData,
          created_at: new Date().toISOString()
        }, { onConflict: 'pcaid' });

      if (studentError) throw studentError;

      // 1.5 Sync with CallTask table
      const sharedFieldsForTask = {
        name: studentData.name,
        phone: studentData.phone,
        proper_batch: studentData.proper_batch,
        joined_batch: studentData.joined_batch,
        school: studentData.school,
        district: studentData.district,
        mail: studentData.mail,
        address: studentData.address,
        asked_class_type: studentData.asked_class_type,
        asked_package_type: studentData.asked_package_type,
        status: 'Joined'
      };

      // Update task where phone matches (handles the sync)
      const syncPhone = leadData?.phone || studentData.phone;
      await supabase
        .from('calltask')
        .update(sharedFieldsForTask)
        .eq('phone', syncPhone);

      // 2. Save Payments
      if (tempPayments.length > 0) {
        const paymentsToInsert = tempPayments.map(p => ({
          pcaid: studentData.pcaid,
          type: p.type,
          class_type: p.class_type,
          package_type: p.package_type,
          payment: p.payment,
          paid_date: p.paid_date,
          activation_date: p.activation_date,
          duration: p.duration,
          expired_date: p.expired_date
        }));

        const { error: paymentError } = await supabase.from('payment').insert(paymentsToInsert);
        if (paymentError) throw paymentError;
      }

      toast.success('All data saved successfully!');
      if (editStudent) {
        navigate('/admin/student-explorer');
      } else {
        // Clear all
        setStudentData({ pcaid: '', name: '', phone: '', proper_batch: '', joined_batch: '', school: '', district: '', mail: '', address: '' });
        setTempPayments([]);
      }
    } catch (err) {
      toast.error('Failed to save data. PCA ID might be duplicate.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMessage = (p: Partial<Payment>) => {
    const typeLabel = p.type === 'class' ? p.class_type : p.package_type;
    const msg = `${typeLabel} ${p.duration} மாதங்களுக்கு activate செய்யப்பட்டுள்ளது.✅`;
    toast.success(copyToClipboard(msg, 'Message'));
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4">Student Form View</h2>
        
        {/* Verification Bar */}
        <div className="flex-1 max-w-md w-full">
          <div className="relative group">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 group-focus-within:text-teal-600 transition-colors">
              <Search size={16} />
            </div>
            <input
              type="text"
              value={verifyQuery}
              onChange={(e) => setVerifyQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all shadow-sm"
              placeholder="Verify PCA ID or Phone Number..."
            />
            <div className="absolute inset-y-0 right-0 flex items-center py-1.5 pr-1.5">
              {verificationStatus.lookupDone && (
                <div className={cn(
                  "flex items-center gap-1.5 px-3 h-full rounded-lg text-[10px] font-black uppercase tracking-wider animate-in fade-in slide-in-from-right-2 duration-300",
                  verificationStatus.exists ? "bg-red-50 text-red-600 border border-red-100" : "bg-green-50 text-green-600 border border-green-100"
                )}>
                  {verificationStatus.exists ? (
                    <>
                      <ShieldAlert size={12}/>
                      Exists
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={12}/>
                      New
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          
          {/* Quick Action Badge if student exists */}
          {verificationStatus.exists && verificationStatus.student && (
            <div className="absolute mt-2 z-10 animate-in fade-in slide-in-from-top-1 duration-200">
               <button 
                onClick={() => navigate('/admin/student-explorer', { state: { search: verificationStatus.student?.pcaid } })}
                className="flex items-center gap-2 px-3 py-1 bg-teal-900 text-white rounded-full text-[10px] font-bold hover:bg-black transition-colors shadow-lg"
              >
                <ExternalLink size={10}/>
                View {verificationStatus.student.name} in Explorer
              </button>
            </div>
          )}
        </div>
      </div>
      
      {/* SECTION 1: STUDENT DATA */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
        <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
          <UserIcon size={20} className="text-teal-600"/>
          Section 1: Student Data
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
          <div className="space-y-4">
             <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">PCA ID</label>
              <div className="relative group">
                <input
                  type="text"
                  value={studentData.pcaid}
                  onChange={(e) => setStudentData({ ...studentData, pcaid: e.target.value.toUpperCase() })}
                  className="w-full pl-4 pr-32 py-2.5 bg-gray-50 border border-gray-200 rounded-xl font-mono text-lg focus:ring-2 focus:ring-teal-500/20"
                  placeholder="PCA-XXXX"
                />
                <button 
                  onClick={handleGenerateID}
                  className="absolute right-1 top-1 bottom-1 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-teal-600/20 active:scale-95"
                >
                  Generate ID
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Name</label>
              <input
                type="text"
                value={studentData.name}
                onChange={(e) => setStudentData({ ...studentData, name: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-700">Proper Batch</label>
                <input
                  type="text"
                  value={studentData.proper_batch}
                  onChange={(e) => setStudentData({ ...studentData, proper_batch: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-700">Joined Batch</label>
                <input
                  type="text"
                  value={studentData.joined_batch}
                  onChange={(e) => setStudentData({ ...studentData, joined_batch: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-700">School</label>
                <input
                  type="text"
                  value={studentData.school}
                  onChange={(e) => setStudentData({ ...studentData, school: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-gray-700">District</label>
                <select
                  value={studentData.district}
                  onChange={(e) => setStudentData({ ...studentData, district: e.target.value })}
                  className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                >
                  <option value="">Select District</option>
                  {SRI_LANKAN_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
             <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Mail</label>
              <input
                type="email"
                value={studentData.mail}
                onChange={(e) => setStudentData({ ...studentData, mail: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
             <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Phone</label>
              <input
                type="text"
                value={studentData.phone}
                onChange={(e) => setStudentData({ ...studentData, phone: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
             <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Address</label>
              <input
                type="text"
                value={studentData.address}
                onChange={(e) => setStudentData({ ...studentData, address: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: PAYMENT MANAGEMENT */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-8">
        <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
          <CreditCard size={20} className="text-teal-600"/>
          Section 2: Payment Management
        </h3>
        
        {/* Entry Row */}
        <div className="p-6 bg-teal-50/50 rounded-2xl border border-teal-100 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
             <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">Entry Type</label>
              <div className="flex bg-white rounded-lg p-1 border border-teal-100">
                <button 
                  onClick={() => setCurrentPayment({ ...currentPayment, type: 'class', class_type: '', package_type: '' })}
                  className={cn("flex-1 px-2 py-1.5 text-xs font-bold rounded-md transition-all", currentPayment.type === 'class' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50')}
                >
                  Class
                </button>
                <button 
                  onClick={() => setCurrentPayment({ ...currentPayment, type: 'package', class_type: '', package_type: '' })}
                  className={cn("flex-1 px-2 py-1.5 text-xs font-bold rounded-md transition-all", currentPayment.type === 'package' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-50')}
                >
                  Package
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">
                {currentPayment.type === 'class' ? 'Class Type' : 'Package Type'}
              </label>
              <select
                value={currentPayment.type === 'class' ? currentPayment.class_type : currentPayment.package_type}
                onChange={(e) => setCurrentPayment({ 
                  ...currentPayment, 
                  [currentPayment.type === 'class' ? 'class_type' : 'package_type']: e.target.value 
                })}
                className="w-full px-3 py-2 bg-white border border-teal-100 rounded-lg text-sm focus:ring-2 focus:ring-teal-500/20 outline-none"
              >
                <option value="">Select Option</option>
                {currentPayment.type === 'class' 
                  ? classTypes.map(c => <option key={c.id} value={c.class_type}>{c.class_type}</option>)
                  : packageTypes.map(p => <option key={p.id} value={p.package_type}>{p.package_type}</option>)
                }
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">Amount</label>
              <input
                type="number"
                value={currentPayment.payment}
                onChange={(e) => setCurrentPayment({ ...currentPayment, payment: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-teal-100 rounded-lg text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">Duration</label>
              <select
                value={currentPayment.duration}
                onChange={(e) => setCurrentPayment({ ...currentPayment, duration: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-teal-100 rounded-lg text-sm"
              >
                {DURATIONS.map(d => <option key={d.label} value={d.label}>{d.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">Paid Date</label>
              <input
                type="date"
                value={currentPayment.paid_date}
                onChange={(e) => setCurrentPayment({ ...currentPayment, paid_date: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-teal-100 rounded-lg text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter">Activation Date</label>
              <input
                type="date"
                value={currentPayment.activation_date}
                onChange={(e) => setCurrentPayment({ ...currentPayment, activation_date: e.target.value })}
                className="w-full px-3 py-2 bg-white border border-teal-100 rounded-lg text-sm"
              />
            </div>
             <div className="flex items-end gap-4">
               <div className="flex-1 space-y-1">
                <label className="text-xs font-bold text-teal-800 uppercase tracking-tighter italic">Preview Expired Date</label>
                <div className="w-full px-3 py-2 bg-gray-100 text-gray-500 rounded-lg text-sm font-bold border border-dashed border-gray-300">
                  {calculateExpiry(currentPayment.activation_date || '', currentPayment.duration || '1 month')}
                </div>
              </div>
              <button
                onClick={handleAddPayment}
                className="h-10 w-10 flex items-center justify-center bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-all active:scale-95 shadow-md shadow-teal-600/20"
              >
                <Plus size={20}/>
              </button>
             </div>
          </div>
        </div>

        {/* Temporary List Table */}
        <div className="overflow-x-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-left border-collapse min-w-[800px]">
             <thead>
              <tr className="bg-gray-50">
                <th className="p-4 text-xs font-black text-gray-400 uppercase">Type</th>
                <th className="p-4 text-xs font-black text-gray-400 uppercase">Option</th>
                <th className="p-4 text-xs font-black text-gray-400 uppercase">Amount</th>
                <th className="p-4 text-xs font-black text-gray-400 uppercase">Duration</th>
                <th className="p-4 text-xs font-black text-gray-400 uppercase text-center">Expired Date</th>
                <th className="p-4 text-xs font-black text-gray-400 uppercase text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {tempPayments.length === 0 ? (
                <tr>
                   <td colSpan={6} className="p-10 text-center text-gray-400 font-medium italic">Payment list is empty</td>
                </tr>
              ) : (
                tempPayments.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-gray-50/50 group">
                    <td className="p-4">
                      <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold uppercase", p.type === 'class' ? 'bg-indigo-50 text-indigo-600' : 'bg-purple-50 text-purple-600')}>
                        {p.type}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-gray-800">{p.type === 'class' ? p.class_type : p.package_type}</td>
                    <td className="p-4 font-mono text-teal-600 font-bold">LKR {p.payment?.toLocaleString()}</td>
                    <td className="p-4 text-sm text-gray-500 font-medium">{p.duration}</td>
                    <td className="p-4 text-center">
                       <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-red-50 text-red-600 rounded text-[10px] font-bold border border-red-100">
                         <Calendar size={12}/>
                         {p.expired_date}
                       </div>
                    </td>
                    <td className="p-4">
                       <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button 
                            onClick={() => handleCopyMessage(p)}
                            className="flex items-center gap-1 px-3 py-1 bg-teal-50 text-teal-700 rounded-lg text-xs font-bold hover:bg-teal-100"
                          >
                           <Copy size={12}/> Msg
                         </button>
                         <button 
                            onClick={() => setTempPayments(tempPayments.filter(item => item.id !== p.id))}
                            className="p-1.5 text-gray-300 hover:text-red-500"
                          >
                           <Trash2 size={16}/>
                         </button>
                       </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end pt-6">
          <button
            onClick={handleSaveAll}
            disabled={loading}
            className="flex items-center gap-2 px-10 py-4 bg-teal-600 text-white font-black text-lg rounded-2xl hover:bg-teal-700 transition-all active:scale-95 shadow-xl shadow-teal-600/30 disabled:opacity-50"
          >
            {loading ? <RefreshCw className="animate-spin" size={24}/> : <Save size={24}/>}
            {loading ? 'Processing...' : 'SAVE DATA'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function StudentExplorer() {
  const navigate = useNavigate();
  const { state: navState } = useLocation();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showClassDropdown, setShowClassDropdown] = useState(false);
  const [showPackageDropdown, setShowPackageDropdown] = useState(false);
  const [classTypes, setClassTypes] = useState<ClassItem[]>([]);
  const [packageTypes, setPackageTypes] = useState<PackageItem[]>([]);
  
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [studentPayments, setStudentPayments] = useState<Payment[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [pendingPaymentEdit, setPendingPaymentEdit] = useState<Payment | null>(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    search: navState?.search || '',
    district: '',
    properBatch: '',
    joinedBatch: '',
    classes: [] as string[],
    packages: [] as string[],
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    fetchStudents();
    fetchItems();

    // Fast sync: Listen for changes in student table
    const sub = supabase.channel('student_explorer_sync').on('postgres_changes', { 
      event: '*', 
      schema: 'public', 
      table: 'student' 
    }, () => fetchStudents()).subscribe();

    return () => { supabase.removeChannel(sub); };
  }, []);

  const fetchItems = async () => {
    const { data: classes } = await supabase.from('class_item').select('*').order('class_type');
    const { data: packages } = await supabase.from('package_item').select('*').order('package_type');
    if (classes) setClassTypes(classes);
    if (packages) setPackageTypes(packages);
  };

  const fetchStudents = async () => {
    const { data } = await supabase
      .from('student')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setStudents(data as Student[]);
    setLoading(false);
  };

  const handleDelete = async (student: Student) => {
    try {
      setDeletingId(student.id);
      
      // 1. Delete from student table
      const { error: studentError } = await supabase
        .from('student')
        .delete()
        .eq('pcaid', student.pcaid);
      
      if (studentError) throw studentError;

      // 2. Delete from payment table (based on pcaid)
      const { error: paymentError } = await supabase
        .from('payment')
        .delete()
        .eq('pcaid', student.pcaid);
      
      if (paymentError) throw paymentError;

      toast.success('Student and payment records deleted');
      
      // Fast sync: Update local state immediately
      setStudents(prev => prev.filter(s => s.pcaid !== student.pcaid));

    } catch (error) {
      toast.error('Failed to delete student records');
      console.error(error);
    } finally {
      setDeletingId(null);
    }
  };

  const fetchStudentPayments = async (pcaid: string) => {
    setLoadingPayments(true);
    const { data, error } = await supabase
      .from('payment')
      .select('*')
      .eq('pcaid', pcaid)
      .order('paid_date', { ascending: false });
    
    if (error) {
      toast.error('Failed to fetch payments');
    } else {
      setStudentPayments(data || []);
    }
    setLoadingPayments(false);
  };

  const handleDeletePayment = async (paymentId: string) => {
    const { error } = await supabase
      .from('payment')
      .delete()
      .eq('id', paymentId);
    
    if (error) {
      toast.error('Failed to delete payment');
    } else {
      toast.success('Payment record deleted');
      setStudentPayments(prev => prev.filter(p => p.id !== paymentId));
    }
    setDeletingPaymentId(null);
  };

  const handleUpdatePayment = async (payment: Payment) => {
    const { error } = await supabase
      .from('payment')
      .update(payment)
      .eq('id', payment.id);
    
    if (error) {
      toast.error('Failed to update payment');
    } else {
      toast.success('Payment updated');
      setStudentPayments(prev => prev.map(p => p.id === payment.id ? payment : p));
      setEditingPaymentId(null);
    }
  };

  const handleExport = () => {
    const data = filteredStudents.map((s, idx) => ({
      'No': idx + 1,
      'PCA ID': s.pcaid,
      'Name': s.name,
      'Phone': s.phone,
      'District': s.district,
      'Proper Batch': s.proper_batch,
      'Joined Batch': s.joined_batch,
      'School': s.school,
      'Mail': s.mail,
      'Address': s.address,
      'Classes': s.asked_class_type,
      'Packages': s.asked_package_type,
      'Enrollment Date': formatDate(s.created_at)
    }));
    exportToExcel(data, 'Student_Directory');
  };

  const filteredStudents = students.filter(s => {
    const searchLower = filters.search.toLowerCase();
    const matchesSearch = !filters.search || 
      s.name.toLowerCase().includes(searchLower) || 
      s.pcaid.toLowerCase().includes(searchLower) || 
      s.phone.includes(filters.search);
    
    const matchesDistrict = !filters.district || s.district === filters.district;
    const matchesProperBatch = !filters.properBatch || (s.proper_batch && s.proper_batch.toLowerCase().includes(filters.properBatch.toLowerCase()));
    const matchesJoinedBatch = !filters.joinedBatch || (s.joined_batch && s.joined_batch.toLowerCase().includes(filters.joinedBatch.toLowerCase()));
    const matchesClasses = filters.classes.length === 0 || (s.asked_class_type && filters.classes.some(c => s.asked_class_type.toLowerCase().includes(c.toLowerCase())));
    const matchesPackages = filters.packages.length === 0 || (s.asked_package_type && filters.packages.some(p => s.asked_package_type.toLowerCase().includes(p.toLowerCase())));
    
    // Date Range Logic
    const studentDate = s.created_at ? new Date(s.created_at).setHours(0,0,0,0) : null;
    const start = filters.startDate ? new Date(filters.startDate).setHours(0,0,0,0) : null;
    const end = filters.endDate ? new Date(filters.endDate).setHours(0,0,0,0) : null;
    
    let matchesDateRange = true;
    if (studentDate) {
      if (start && studentDate < start) matchesDateRange = false;
      if (end && studentDate > end) matchesDateRange = false;
    } else if (start || end) {
      matchesDateRange = false;
    }

    return matchesSearch && matchesDistrict && matchesProperBatch && matchesJoinedBatch && matchesClasses && matchesPackages && matchesDateRange;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 w-full">
        {/* Top Row: Search and Quick Filters */}
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4 whitespace-nowrap">Student Explorer</h2>
          
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            <div className="flex flex-wrap items-center bg-white rounded-xl shadow-sm border border-gray-100 p-1 gap-1 w-full lg:w-auto">
              {/* Count */}
              <div className="px-3 py-1 bg-teal-50/50 rounded-lg w-full sm:w-auto text-center order-last sm:order-first">
                 <span className="text-[10px] font-black text-teal-600 uppercase whitespace-nowrap">Count: {filteredStudents.length}</span>
              </div>

              {/* Search */}
              <div className="relative flex items-center px-3 min-w-[200px] flex-1">
                <Search size={14} className="text-gray-400 mr-2 flex-shrink-0" />
                <input 
                  type="text"
                  placeholder="Search..."
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="w-full text-xs font-bold text-gray-600 border-none outline-none bg-transparent placeholder:text-gray-300 py-1.5"
                />
              </div>

              {/* District Dropdown */}
              <select 
                value={filters.district}
                onChange={(e) => setFilters({ ...filters, district: e.target.value })}
                className="px-3 py-1.5 text-xs font-bold text-gray-600 border-none outline-none bg-transparent cursor-pointer min-w-[120px]"
              >
                <option value="">All Districts</option>
                {SRI_LANKAN_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>

              <div className="bg-gray-100 w-px my-1 hidden sm:block" />

              {/* Batch Filters */}
              <div className="flex items-center">
                <input 
                  type="text"
                  placeholder="Proper Batch..."
                  value={filters.properBatch}
                  onChange={(e) => setFilters({ ...filters, properBatch: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold text-gray-600 border-none outline-none bg-transparent w-[100px] placeholder:text-gray-300 border-r border-gray-100"
                />
                <input 
                  type="text"
                  placeholder="Joined Batch..."
                  value={filters.joinedBatch}
                  onChange={(e) => setFilters({ ...filters, joinedBatch: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold text-gray-600 border-none outline-none bg-transparent w-[100px] placeholder:text-gray-300"
                />
              </div>

              <div className="bg-gray-100 w-px my-1 hidden sm:block" />
              
              {/* Multi-Select Class Filter */}
              <div className="relative">
                <button 
                  onClick={() => setShowClassDropdown(!showClassDropdown)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-600 outline-none bg-transparent min-w-[130px] justify-between cursor-pointer"
                >
                  <span className="truncate max-w-[100px]">
                    {filters.classes.length === 0 ? 'All Classes' : 
                     filters.classes.length === 1 ? filters.classes[0] : 
                     `${filters.classes.length} Classes`}
                  </span>
                  <ChevronDown size={14} className={`text-gray-400 transition-transform ${showClassDropdown ? 'rotate-180' : ''}`} />
                </button>

                {showClassDropdown && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowClassDropdown(false)} />
                    <div className="absolute left-0 mt-2 w-[220px] bg-white rounded-xl shadow-2xl border border-gray-100 py-2 z-50 max-h-[300px] overflow-auto animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3 py-1 mb-1 border-b border-gray-50 flex items-center justify-between">
                        <span className="text-[10px] font-black text-gray-400 uppercase">Select Classes</span>
                        {filters.classes.length > 0 && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, classes: [] }); }}
                            className="text-[10px] font-bold text-teal-600 hover:text-teal-700"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      {classTypes.map(c => {
                        const isSelected = filters.classes.includes(c.class_type);
                        return (
                          <button
                            key={c.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              const newClasses = isSelected 
                                ? filters.classes.filter(item => item !== c.class_type)
                                : [...filters.classes, c.class_type];
                              setFilters({ ...filters, classes: newClasses });
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold transition-colors ${isSelected ? 'bg-teal-50 text-teal-700' : 'text-gray-600 hover:bg-gray-50'}`}
                          >
                            {c.class_type}
                            {isSelected && <Check size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="bg-gray-100 w-px my-1 hidden sm:block" />

              {/* Multi-Select Package Filter */}
              <div className="relative">
                <button 
                  onClick={() => setShowPackageDropdown(!showPackageDropdown)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-gray-600 outline-none bg-transparent min-w-[130px] justify-between cursor-pointer"
                >
                  <span className="truncate max-w-[100px]">
                    {filters.packages.length === 0 ? 'All Packages' : 
                     filters.packages.length === 1 ? filters.packages[0] : 
                     `${filters.packages.length} Packages`}
                  </span>
                  <ChevronDown size={14} className={`text-gray-400 transition-transform ${showPackageDropdown ? 'rotate-180' : ''}`} />
                </button>

                {showPackageDropdown && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowPackageDropdown(false)} />
                    <div className="absolute left-0 mt-2 w-[220px] bg-white rounded-xl shadow-2xl border border-gray-100 py-2 z-50 max-h-[300px] overflow-auto animate-in fade-in zoom-in-95 duration-100">
                      <div className="px-3 py-1 mb-1 border-b border-gray-50 flex items-center justify-between">
                        <span className="text-[10px] font-black text-gray-400 uppercase">Select Packages</span>
                        {filters.packages.length > 0 && (
                          <button 
                            onClick={(e) => { e.stopPropagation(); setFilters({ ...filters, packages: [] }); }}
                            className="text-[10px] font-bold text-teal-600 hover:text-teal-700"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      {packageTypes.map(p => {
                        const isSelected = filters.packages.includes(p.package_type);
                        return (
                          <button
                            key={p.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              const newPackages = isSelected 
                                ? filters.packages.filter(item => item !== p.package_type)
                                : [...filters.packages, p.package_type];
                              setFilters({ ...filters, packages: newPackages });
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold transition-colors ${isSelected ? 'bg-teal-50 text-teal-700' : 'text-gray-600 hover:bg-gray-50'}`}
                          >
                            {p.package_type}
                            {isSelected && <Check size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="bg-gray-100 w-px my-1 hidden sm:block" />

              {/* Date Range Filter */}
              <div className="flex items-center px-2 py-1.5 w-full sm:w-auto border-t sm:border-t-0 sm:border-l border-gray-100 mt-1 sm:mt-0">
                <Calendar size={14} className="text-gray-400 mr-2 flex-shrink-0" />
                <div className="flex items-center gap-1 flex-1">
                  <input 
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                    className="text-[10px] font-bold text-gray-600 border-none outline-none bg-transparent cursor-pointer flex-1"
                    title="From Date"
                  />
                  <span className="text-[10px] text-gray-300 font-bold">to</span>
                  <input 
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                    className="text-[10px] font-bold text-gray-600 border-none outline-none bg-transparent cursor-pointer flex-1"
                    title="To Date"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons Row */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap"
              >
                <FileDown size={18} />
                Export
              </button>

              <div className="flex items-center px-3 py-2 bg-white border border-gray-100 rounded-xl shadow-sm whitespace-nowrap">
                <span className="text-[10px] font-bold text-gray-400 uppercase mr-2">Count</span>
                <span className="text-sm font-black text-teal-600">{filteredStudents.length}</span>
              </div>

              {(filters.district || filters.classes.length > 0 || filters.packages.length > 0 || filters.startDate || filters.endDate || filters.search || filters.properBatch || filters.joinedBatch) && (
                <button
                  onClick={() => setFilters({ district: '', classes: [], packages: [], startDate: '', endDate: '', search: '', properBatch: '', joinedBatch: '' })}
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                  title="Clear Filters"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="max-h-[600px] overflow-y-auto overflow-x-auto scrollbar-visible">
          <table className="w-full text-left border-collapse min-w-[900px] table-fixed">
            <thead className="sticky top-0 z-20">
              <tr className="bg-teal-600">
                <th className="p-4 font-bold text-white text-center w-[50px]">No</th>
                <th className="p-4 font-bold text-white w-[120px]">PCA ID</th>
                <th className="p-4 font-bold text-white w-[220px]">Student Name</th>
                <th className="p-4 font-bold text-white w-[130px]">Phone</th>
                <th className="p-4 font-bold text-white w-[180px]">District</th>
                <th className="p-4 font-bold text-white text-center w-[200px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={6} className="p-10 text-center text-gray-400">Loading students...</td></tr>
              ) : filteredStudents.length === 0 ? (
                <tr><td colSpan={6} className="p-10 text-center text-gray-400">No students found</td></tr>
              ) : (
                filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-gray-50/50 transition-colors group">
                    <td className="p-4 text-center text-gray-400 text-sm">{idx + 1}</td>
                    <td className="p-4 font-mono font-bold text-teal-600">
                      <div className="flex items-center gap-2">
                        {s.pcaid}
                        <button 
                          onClick={() => toast.success(copyToClipboard(s.pcaid, 'PCA ID'))}
                          className="p-1 text-gray-300 hover:text-teal-600 transition-colors"
                        >
                          <Copy size={12}/>
                        </button>
                      </div>
                    </td>
                    <td className="p-4 font-bold text-gray-900">
                      <div className="flex items-center gap-2">
                        {s.name}
                        <button 
                          onClick={() => toast.success(copyToClipboard(s.name, 'Name'))}
                          className="p-1 text-gray-300 hover:text-teal-600 transition-colors"
                        >
                          <Copy size={12}/>
                        </button>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        {s.phone}
                        <button 
                          onClick={() => toast.success(copyToClipboard(s.phone, 'Phone'))}
                          className="p-1 text-gray-300 hover:text-teal-600 transition-colors"
                        >
                          <Copy size={12}/>
                        </button>
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        {s.district}
                        <button 
                          onClick={() => toast.success(copyToClipboard(s.district || '', 'District'))}
                          className="p-1 text-gray-300 hover:text-teal-600 transition-colors"
                        >
                          <Copy size={12}/>
                        </button>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => { setViewingStudent(s); fetchStudentPayments(s.pcaid); }}
                          className="p-2 text-gray-400 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                          title="View Payments"
                        >
                          <Eye size={18} />
                        </button>
                        <button 
                          onClick={() => navigate('/admin/student-form', { state: { student: s } })}
                          className="p-2 text-gray-400 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                          title="Edit Student"
                        >
                          <Edit size={18} />
                        </button>
                        {deletingId === s.id ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleDelete(s)} className="px-2 py-1 bg-red-600 text-white text-[10px] font-black rounded uppercase">Yes</button>
                            <button onClick={() => setDeletingId(null)} className="px-2 py-1 bg-gray-200 text-gray-600 text-[10px] font-black rounded uppercase">No</button>
                          </div>
                        ) : (
                          <button 
                            onClick={() => setDeletingId(s.id)}
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Details Modal */}
      {viewingStudent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-teal-900/40 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[85vh] overflow-hidden flex flex-col border border-teal-100 animate-in zoom-in-95 duration-300">
            {/* Header */}
            <div className="px-6 py-4 bg-teal-50 border-b border-teal-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-100 rounded-xl text-teal-600">
                  <CreditCard size={20}/>
                </div>
                <div>
                  <h3 className="font-black text-teal-900 uppercase tracking-tighter">Payment History</h3>
                  <p className="text-[10px] font-bold text-teal-600 uppercase italic leading-none">
                    {viewingStudent.name} • {viewingStudent.pcaid}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setViewingStudent(null)}
                className="p-2 hover:bg-teal-100 rounded-xl transition-colors text-teal-400 hover:text-teal-600"
              >
                <X size={20}/>
              </button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-auto flex-1">
              {loadingPayments ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <RefreshCw className="animate-spin text-teal-600" size={32}/>
                  <span className="text-xs font-bold text-gray-400 uppercase">Fetching payments...</span>
                </div>
              ) : studentPayments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                    <CreditCard size={32} className="text-gray-200" />
                  </div>
                  <p className="text-sm font-bold text-gray-400 italic">No payment history found for this student.</p>
                </div>
              ) : (
                <div className="overflow-hidden border border-gray-100 rounded-2xl">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Paid Date</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Activation</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Expiry</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Type</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Details</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase">Amount</th>
                        <th className="px-4 py-3 text-[10px] font-black text-gray-400 uppercase text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {studentPayments.map(p => {
                        const isEditing = editingPaymentId === p.id;
                        const currentData = isEditing ? pendingPaymentEdit : p;
                        
                        return (
                          <tr key={p.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="px-4 py-3 whitespace-nowrap">
                              {isEditing && pendingPaymentEdit ? (
                                <input 
                                  type="date" 
                                  value={pendingPaymentEdit.paid_date}
                                  onChange={(e) => setPendingPaymentEdit({ ...pendingPaymentEdit, paid_date: e.target.value })}
                                  className="text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-100 rounded px-1"
                                />
                              ) : (
                                <span className="text-[11px] font-bold text-gray-600">{formatDate(p.paid_date)}</span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {isEditing && pendingPaymentEdit ? (
                                <input 
                                  type="date" 
                                  value={pendingPaymentEdit.activation_date}
                                  onChange={(e) => {
                                    const newDate = e.target.value;
                                    setPendingPaymentEdit({ 
                                      ...pendingPaymentEdit, 
                                      activation_date: newDate,
                                      expired_date: calculateExpiry(newDate, pendingPaymentEdit.duration)
                                    });
                                  }}
                                  className="text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-100 rounded px-1"
                                />
                              ) : (
                                <span className="text-[11px] font-bold text-gray-600">{formatDate(p.activation_date)}</span>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {isEditing && pendingPaymentEdit ? (
                                <div className="text-[11px] font-bold text-red-600 bg-red-50 border border-red-100 rounded px-1">
                                  {pendingPaymentEdit.expired_date}
                                </div>
                              ) : (
                                <span className="text-[11px] font-bold text-red-600 bg-red-50 px-1 rounded">{formatDate(p.expired_date)}</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${p.type === 'class' ? 'bg-blue-50 text-blue-600 border border-blue-100' : 'bg-purple-50 text-purple-600 border border-purple-100'}`}>
                                {p.type}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-[11px] font-bold text-gray-900">{p.type === 'class' ? p.class_type : p.package_type}</span>
                            </td>
                            <td className="px-4 py-3">
                              {isEditing && pendingPaymentEdit ? (
                                <div className="space-y-2">
                                  <input 
                                    type="number" 
                                    value={pendingPaymentEdit.payment}
                                    onChange={(e) => setPendingPaymentEdit({ ...pendingPaymentEdit, payment: Number(e.target.value) })}
                                    className="w-20 text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-100 rounded px-1 block"
                                  />
                                  <select
                                    value={pendingPaymentEdit.duration}
                                    onChange={(e) => {
                                      const newDuration = e.target.value;
                                      setPendingPaymentEdit({
                                        ...pendingPaymentEdit,
                                        duration: newDuration,
                                        expired_date: calculateExpiry(pendingPaymentEdit.activation_date, newDuration)
                                      });
                                    }}
                                    className="text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-100 rounded px-1 block"
                                  >
                                    {DURATIONS.map(d => <option key={d.label} value={d.label}>{d.label}</option>)}
                                  </select>
                                </div>
                              ) : (
                                <div className="flex flex-col">
                                  <span className="text-[11px] font-black text-teal-600">Rs. {p.payment?.toLocaleString()}</span>
                                  <span className="text-[9px] font-bold text-gray-400 capitalize">{p.duration}</span>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-center gap-1">
                                {isEditing ? (
                                  <>
                                    <button 
                                      onClick={() => pendingPaymentEdit && handleUpdatePayment(pendingPaymentEdit)}
                                      className="p-1.5 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
                                      title="Save Changes"
                                    >
                                      <Save size={14} />
                                    </button>
                                    <button 
                                      onClick={() => { setEditingPaymentId(null); setPendingPaymentEdit(null); }}
                                      className="p-1.5 bg-gray-100 text-gray-400 rounded-lg hover:bg-gray-200 transition-colors"
                                      title="Cancel"
                                    >
                                      <X size={14} />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button 
                                      onClick={() => { setEditingPaymentId(p.id); setPendingPaymentEdit(p); }}
                                      className="p-1.5 text-gray-400 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                                      title="Edit Payment"
                                    >
                                      <Edit size={14} />
                                    </button>
                                    
                                    {deletingPaymentId === p.id ? (
                                      <div className="flex items-center gap-1">
                                        <button 
                                          onClick={() => handleDeletePayment(p.id)}
                                          className="px-2 py-1 bg-red-600 text-white text-[8px] font-black rounded uppercase"
                                        >
                                          Yes
                                        </button>
                                        <button 
                                          onClick={() => setDeletingPaymentId(null)}
                                          className="px-2 py-1 bg-gray-200 text-gray-600 text-[8px] font-black rounded uppercase"
                                        >
                                          No
                                        </button>
                                      </div>
                                    ) : (
                                      <button 
                                        onClick={() => setDeletingPaymentId(p.id)}
                                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        title="Delete Payment"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button 
                onClick={() => setViewingStudent(null)}
                className="px-6 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl font-bold text-xs hover:bg-gray-50 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
