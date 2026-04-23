import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { 
  Plus, 
  RotateCcw, 
  Search, 
  FileDown, 
  Copy, 
  Edit, 
  Trash2, 
  ExternalLink,
  ChevronRight,
  Filter,
  CheckCircle2,
  Calendar,
  X,
  ChevronDown,
  Check
} from 'lucide-react';
import { 
  CallTask, 
  ClassItem, 
  PackageItem, 
  SRI_LANKAN_DISTRICTS, 
  CallStatus, 
  LeadStatus 
} from '../types';
import { useAuth } from '../hooks/useAuth';
import { cn, formatDate, copyToClipboard, exportToExcel } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export function CallTaskForm({ editData, onComplete }: { editData?: CallTask; onComplete?: (updatedTask?: CallTask) => void }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [classTypes, setClassTypes] = useState<ClassItem[]>([]);
  const [packageTypes, setPackageTypes] = useState<PackageItem[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedPackage, setSelectedPackage] = useState('');
  
  const [formData, setFormData] = useState({
    name: editData?.name || '',
    phone: editData?.phone || '',
    proper_batch: editData?.proper_batch || '',
    joined_batch: editData?.joined_batch || '',
    school: editData?.school || '',
    district: editData?.district || '',
    mail: editData?.mail || '',
    address: editData?.address || '',
    asked_class_type: editData?.asked_class_type || '',
    asked_package_type: editData?.asked_package_type || '',
    first_call_status: editData?.first_call_status || 'Pending' as CallStatus,
    first_call_date: editData?.first_call_date || '',
    second_call_status: editData?.second_call_status || 'Pending' as CallStatus,
    second_call_date: editData?.second_call_date || '',
    third_call_status: editData?.third_call_status || 'Pending' as CallStatus,
    third_call_date: editData?.third_call_date || '',
    note: editData?.note || '',
    status: editData?.status || 'Not Sure' as LeadStatus
  });

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    const { data: classes } = await supabase.from('class_item').select('*').order('class_type');
    const { data: packages } = await supabase.from('package_item').select('*').order('package_type');
    if (classes) setClassTypes(classes);
    if (packages) setPackageTypes(packages);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      toast.error('Name and Phone are required');
      return;
    }

    setLoading(true);
    try {
      const dataToSave = {
        ...formData,
        first_call_date: formData.first_call_date || null,
        second_call_date: formData.second_call_date || null,
        third_call_date: formData.third_call_date || null
      };

      if (editData) {
        const { data, error } = await supabase
          .from('calltask')
          .update(dataToSave)
          .eq('id', editData.id)
          .select()
          .single();
        if (error) throw error;

        // Sync with Student table
        const sharedFields = {
          name: formData.name,
          phone: formData.phone,
          proper_batch: formData.proper_batch,
          joined_batch: formData.joined_batch,
          school: formData.school,
          district: formData.district,
          mail: formData.mail,
          address: formData.address,
          asked_class_type: formData.asked_class_type,
          asked_package_type: formData.asked_package_type
        };

        await supabase
          .from('student')
          .update(sharedFields)
          .eq('phone', editData.phone);

        toast.success('Call task updated & synced');
        if (onComplete) onComplete(data as CallTask);
      } else {
        const { data, error } = await supabase
          .from('calltask')
          .insert({
            ...dataToSave,
            admin: user?.username,
            created_at: new Date().toISOString()
          })
          .select()
          .single();
        if (error) throw error;
        toast.success('Call task saved');
        handleClear();
        if (onComplete) onComplete(data as CallTask);
      }
    } catch (err) {
      toast.error('Failed to save call task');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFormData({
      name: '', phone: '', proper_batch: '', joined_batch: '', school: '',
      district: '', mail: '', address: '', asked_class_type: '', asked_package_type: '',
      first_call_status: 'Pending', first_call_date: '',
      second_call_status: 'Pending', second_call_date: '',
      third_call_status: 'Pending', third_call_date: '',
      note: '', status: 'Not Sure'
    });
    setSelectedClass('');
    setSelectedPackage('');
  };

  const handleAddClass = () => {
    if (!selectedClass) return;
    const current = formData.asked_class_type ? formData.asked_class_type.split(', ') : [];
    if (current.includes(selectedClass)) {
      toast.error('Class already added');
      return;
    }
    const updated = [...current, selectedClass].join(', ');
    setFormData({ ...formData, asked_class_type: updated });
    setSelectedClass('');
  };

  const handleRemoveClass = (val: string) => {
    const updated = formData.asked_class_type
      .split(', ')
      .filter(c => c !== val)
      .join(', ');
    setFormData({ ...formData, asked_class_type: updated });
  };

  const handleAddPackage = () => {
    if (!selectedPackage) return;
    const current = formData.asked_package_type ? formData.asked_package_type.split(', ') : [];
    if (current.includes(selectedPackage)) {
      toast.error('Package already added');
      return;
    }
    const updated = [...current, selectedPackage].join(', ');
    setFormData({ ...formData, asked_package_type: updated });
    setSelectedPackage('');
  };

  const handleRemovePackage = (val: string) => {
    const updated = formData.asked_package_type
      .split(', ')
      .filter(p => p !== val)
      .join(', ');
    setFormData({ ...formData, asked_package_type: updated });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6 border-l-4 border-teal-600 pl-4">
        {editData ? 'Edit Call Task' : 'New Call Task'}
      </h2>
      
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col gap-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-6">
          {/* Left Column */}
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="Full Name"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Proper Batch</label>
              <input
                type="text"
                value={formData.proper_batch}
                onChange={(e) => setFormData({ ...formData, proper_batch: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="e.g. 2024"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Joined Batch</label>
              <input
                type="text"
                value={formData.joined_batch}
                onChange={(e) => setFormData({ ...formData, joined_batch: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="e.g. 2024 June"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">School</label>
              <input
                type="text"
                value={formData.school}
                onChange={(e) => setFormData({ ...formData, school: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="School Name"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">District</label>
              <select
                value={formData.district}
                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              >
                <option value="">Select District</option>
                {SRI_LANKAN_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Mail</label>
              <input
                type="email"
                value={formData.mail}
                onChange={(e) => setFormData({ ...formData, mail: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="Email Address"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Phone</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="Phone Number"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Address</label>
              <textarea
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 h-24"
                placeholder="Home Address"
              />
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
                <label className="text-sm font-semibold text-gray-700">Asked Class Type</label>
                <div className="flex gap-2 text-white">
                  <select
                    value={selectedClass}
                    onChange={(e) => setSelectedClass(e.target.value)}
                    className="flex-1 px-4 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none text-gray-700 font-medium"
                  >
                    <option value="">Select Class</option>
                    {classTypes.map(ct => <option key={ct.id} value={ct.class_type}>{ct.class_type}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddClass}
                    className="p-2 bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.asked_class_type.split(', ').filter(Boolean).map(c => (
                    <div key={c} className="flex items-center gap-2 px-3 py-1 bg-white border border-teal-100 rounded-full text-xs font-bold text-teal-700">
                      <span>{c}</span>
                      <button type="button" onClick={() => handleRemoveClass(c)} className="text-red-400 hover:text-red-600 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 p-4 bg-gray-50 rounded-xl border border-gray-100">
                <label className="text-sm font-semibold text-gray-700">Asked Package Type</label>
                <div className="flex gap-2 text-white">
                  <select
                    value={selectedPackage}
                    onChange={(e) => setSelectedPackage(e.target.value)}
                    className="flex-1 px-4 py-2 bg-white border border-gray-200 rounded-lg focus:outline-none text-gray-700 font-medium"
                  >
                    <option value="">Select Package</option>
                    {packageTypes.map(pt => <option key={pt.id} value={pt.package_type}>{pt.package_type}</option>)}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddPackage}
                    className="p-2 bg-teal-600 rounded-lg hover:bg-teal-700 transition-colors"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.asked_package_type.split(', ').filter(Boolean).map(p => (
                    <div key={p} className="flex items-center gap-2 px-3 py-1 bg-white border border-teal-100 rounded-full text-xs font-bold text-teal-700">
                      <span>{p}</span>
                      <button type="button" onClick={() => handleRemovePackage(p)} className="text-red-400 hover:text-red-600 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 bg-teal-50/50 rounded-xl space-y-4 border border-teal-100">
              <h3 className="text-sm font-bold text-teal-800 uppercase tracking-wider">Call Summary</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">1st Call Status</label>
                  <select
                    value={formData.first_call_status}
                    onChange={(e) => setFormData({ ...formData, first_call_status: e.target.value as CallStatus })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="No Answer">No Answer</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">1st Call Date</label>
                  <input
                    type="date"
                    value={formData.first_call_date}
                    onChange={(e) => setFormData({ ...formData, first_call_date: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">2nd Call Status</label>
                  <select
                    value={formData.second_call_status}
                    onChange={(e) => setFormData({ ...formData, second_call_status: e.target.value as CallStatus })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="No Answer">No Answer</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">2nd Call Date</label>
                  <input
                    type="date"
                    value={formData.second_call_date}
                    onChange={(e) => setFormData({ ...formData, second_call_date: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">3rd Call Status</label>
                  <select
                    value={formData.third_call_status}
                    onChange={(e) => setFormData({ ...formData, third_call_status: e.target.value as CallStatus })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="No Answer">No Answer</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-500">3rd Call Date</label>
                  <input
                    type="date"
                    value={formData.third_call_date}
                    onChange={(e) => setFormData({ ...formData, third_call_date: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-teal-200 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-700">Note</label>
              <input
                type="text"
                value={formData.note}
                onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                placeholder="Any special remarks"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-4 pt-4 border-t border-gray-100">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-teal-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Saving...' : editData ? 'Update' : 'Save'}
          </button>
          {!editData && (
            <button
              type="button"
              onClick={handleClear}
              className="px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-all"
            >
              Clear
            </button>
          )}
          {editData && (
            <button
              type="button"
              onClick={onComplete}
              className="px-6 py-3 bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-xl transition-all"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

export function CallTaskDisplay() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<CallTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTask, setEditingTask] = useState<CallTask | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [undoingId, setUndoingId] = useState<string | null>(null);
  const [showClassDropdown, setShowClassDropdown] = useState(false);
  const [showPackageDropdown, setShowPackageDropdown] = useState(false);
  const [classTypes, setClassTypes] = useState<ClassItem[]>([]);
  const [packageTypes, setPackageTypes] = useState<PackageItem[]>([]);
  const [filters, setFilters] = useState({
    status: '',
    district: '',
    classes: [] as string[],
    packages: [] as string[],
    properBatch: '',
    joinedBatch: '',
    startDate: '',
    endDate: '',
    search: ''
  });

  useEffect(() => {
    fetchTasks();
    fetchItems();
    const sub = supabase.channel('calltask_updates').on('postgres_changes', { event: '*', schema: 'public', table: 'calltask' }, () => fetchTasks()).subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [user]);

  const fetchItems = async () => {
    const { data: classes } = await supabase.from('class_item').select('*').order('class_type');
    const { data: packages } = await supabase.from('package_item').select('*').order('package_type');
    if (classes) setClassTypes(classes);
    if (packages) setPackageTypes(packages);
  };

  const fetchTasks = async () => {
    if (!user) return;
    
    let query = supabase.from('calltask').select('*');
    
    // Only filter by admin if the user is NOT a super_admin
    if (user.admin_type !== 'super_admin') {
      query = query.eq('admin', user.username);
    }
    
    const { data } = await query.order('created_at', { ascending: false });
    
    if (data) setTasks(data as CallTask[]);
    setLoading(false);
  };

  const filteredTasks = tasks.filter(t => {
    const searchLower = filters.search.toLowerCase();
    const matchesSearch = !filters.search || 
      (t.name?.toLowerCase().includes(searchLower)) || 
      (t.phone?.includes(filters.search));

    const matchesStatus = !filters.status || t.status === filters.status;
    const matchesDistrict = !filters.district || t.district === filters.district;
    const matchesClasses = filters.classes.length === 0 || 
      (t.asked_class_type && filters.classes.some(c => t.asked_class_type?.toLowerCase().includes(c.toLowerCase())));
    const matchesPackages = filters.packages.length === 0 || 
      (t.asked_package_type && filters.packages.some(p => t.asked_package_type?.toLowerCase().includes(p.toLowerCase())));
    const matchesProperBatch = !filters.properBatch || 
      (t.proper_batch && t.proper_batch.toLowerCase().includes(filters.properBatch.toLowerCase()));
    const matchesJoinedBatch = !filters.joinedBatch || 
      (t.joined_batch && t.joined_batch.toLowerCase().includes(filters.joinedBatch.toLowerCase()));
    
    // Date Range Logic
    const taskDate = t.created_at ? new Date(t.created_at).setHours(0,0,0,0) : null;
    const start = filters.startDate ? new Date(filters.startDate).setHours(0,0,0,0) : null;
    const end = filters.endDate ? new Date(filters.endDate).setHours(0,0,0,0) : null;
    
    let matchesDateRange = true;
    if (taskDate) {
      if (start && taskDate < start) matchesDateRange = false;
      if (end && taskDate > end) matchesDateRange = false;
    } else if (start || end) {
      matchesDateRange = false;
    }

    return matchesSearch && matchesStatus && matchesDistrict && matchesClasses && matchesPackages && matchesProperBatch && matchesJoinedBatch && matchesDateRange;
  });

  const handleDelete = async (task: CallTask) => {
    try {
      setDeletingId(task.id);
      
      // 1. Find and delete student/payment records by phone
      if (task.phone) {
        const { data: studentRecords } = await supabase
          .from('student')
          .select('pcaid')
          .eq('phone', task.phone);

        if (studentRecords && studentRecords.length > 0) {
          for (const record of studentRecords) {
            // Delete payments
            await supabase.from('payment').delete().eq('pcaid', record.pcaid);
            // Delete student
            await supabase.from('student').delete().eq('pcaid', record.pcaid);
          }
        }
      }

      // 2. Delete the call task itself
      const { error: taskError } = await supabase
        .from('calltask')
        .delete()
        .eq('id', task.id);
      
      if (taskError) throw taskError;

      toast.success('Task and associated student records deleted');
      setTasks(prev => prev.filter(t => t.id !== task.id));
    } catch (error) {
      toast.error('Failed to delete task or related records');
      console.error(error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleUndoJoin = async (task: CallTask) => {
    try {
      setLoading(true);
      
      // 1. Find student by phone
      const { data: studentRecords, error: studentError } = await supabase
        .from('student')
        .select('pcaid')
        .eq('phone', task.phone);
      
      if (studentError) throw studentError;

      if (studentRecords && studentRecords.length > 0) {
        // Handle potentially multiple records with same phone if any
        for (const record of studentRecords) {
          const pcaid = record.pcaid;

          // 2. Delete payments
          const { error: paymentError } = await supabase
            .from('payment')
            .delete()
            .eq('pcaid', pcaid);
          
          if (paymentError) throw paymentError;

          // 3. Delete student
          const { error: deleteStudentError } = await supabase
            .from('student')
            .delete()
            .eq('pcaid', pcaid);
          
          if (deleteStudentError) throw deleteStudentError;
        }
      }

      // 4. Update call task status
      const { error: updateTaskError } = await supabase
        .from('calltask')
        .update({ status: 'Not Sure' })
        .eq('id', task.id);
      
      if (updateTaskError) throw updateTaskError;

      toast.success('Successfully undone join status');
      
      // Fast sync: update local state
      setTasks(prev => prev.map(t => 
        t.id === task.id ? { ...t, status: 'Not Sure' as LeadStatus } : t
      ));

    } catch (err) {
      toast.error('Failed to undo join');
      console.error(err);
    } finally {
      setLoading(false);
      setUndoingId(null);
    }
  };

  const handleExport = () => {
    const data = filteredTasks.map((t, idx) => ({
      'No': idx + 1,
      'Name': t.name,
      'Phone': t.phone,
      'District': t.district,
      'Proper Batch': t.proper_batch,
      'Joined Batch': t.joined_batch,
      'School': t.school,
      'Mail': t.mail,
      'Address': t.address,
      'Class': t.asked_class_type,
      'Package': t.asked_package_type,
      '1st Call': t.first_call_status,
      '2nd Call': t.second_call_status,
      '3rd Call': t.third_call_status,
      'Status': t.status,
      'Date': formatDate(t.created_at)
    }));
    exportToExcel(data, `Call_Tasks_${user?.username}`);
  };

  const handleComplete = (task?: CallTask) => {
    if (task) {
      setTasks(prev => {
        const exists = prev.find(t => t.id === task.id);
        if (exists) {
          return prev.map(t => t.id === task.id ? task : t);
        } else {
          return [task, ...prev];
        }
      });
    }
    setEditingTask(null);
  };

  if (editingTask) {
    return <CallTaskForm editData={editingTask} onComplete={handleComplete} />;
  }

  return (
    <div className="space-y-6">
        <div className="flex flex-col gap-4 w-full">
          {/* Top Row: Search and Quick Filters */}
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
          <h2 className="text-xl md:text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4 whitespace-nowrap">Call Tasks</h2>
          
          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            <div className="flex flex-wrap items-center bg-white rounded-xl shadow-sm border border-gray-100 p-1 gap-1 w-full lg:w-auto">
              {/* Count */}
              <div className="px-3 py-1.5 bg-teal-50/50 rounded-lg w-full sm:w-auto text-center order-last sm:order-first">
                 <span className="text-[10px] font-black text-teal-600 uppercase whitespace-nowrap tracking-tight">Count: {filteredTasks.length}</span>
              </div>

              {/* Search */}
              <div className="relative flex items-center px-3 min-w-[200px] flex-1">
                <Search size={14} className="text-gray-400 mr-2 flex-shrink-0" />
                <input 
                  type="text"
                  placeholder="Search Lead..."
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                  className="w-full text-xs font-bold text-gray-600 border-none outline-none bg-transparent placeholder:text-gray-300 py-2"
                />
              </div>

                {/* Status Dropdown */}
                <select 
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                  className="px-3 py-1.5 text-xs font-bold text-gray-600 border-none outline-none bg-transparent cursor-pointer"
                >
                  <option value="">All Statuses</option>
                  <option value="Not Sure">Not Sure</option>
                  <option value="Joined">Joined</option>
                  <option value="Not Join">Not Join</option>
                </select>

                <div className="bg-gray-100 w-px my-1 hidden sm:block" />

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

                {/* Date Range Filter */}
                <div className="flex items-center px-2 py-1.5 w-full sm:w-auto border-t sm:border-l sm:border-t-0 border-gray-100 mt-1 sm:mt-0">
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

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={handleExport}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-teal-50 text-teal-700 hover:bg-teal-100 rounded-xl font-bold text-sm transition-colors shadow-sm whitespace-nowrap"
                >
                  <FileDown size={18} />
                  Export
                </button>

                {(filters.status || filters.district || filters.classes.length > 0 || filters.packages.length > 0 || filters.properBatch || filters.joinedBatch || filters.startDate || filters.endDate || filters.search) && (
                  <button
                    onClick={() => setFilters({ status: '', district: '', classes: [], packages: [], properBatch: '', joinedBatch: '', startDate: '', endDate: '', search: '' })}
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

      <div className="max-h-[600px] overflow-y-auto overflow-x-auto bg-white rounded-2xl shadow-sm border border-gray-100 relative">
        <table className="w-full text-left border-collapse min-w-[1450px]">
          <thead className="sticky top-0 z-30">
            <tr className="bg-teal-600">
              <th className="p-4 font-bold text-white text-center sticky left-0 top-0 z-40 bg-teal-600 w-[50px]">No</th>
              <th className="p-4 font-bold text-white sticky left-[50px] top-0 z-40 bg-teal-600 min-w-[180px]">Name</th>
              <th className="p-4 font-bold text-white min-w-[120px] bg-teal-600">Phone</th>
              <th className="p-4 font-bold text-white min-w-[120px] bg-teal-600">District</th>
              <th className="p-4 font-bold text-white min-w-[130px] bg-teal-600">Class</th>
              <th className="p-4 font-bold text-white min-w-[130px] bg-teal-600">Package</th>
              <th className="p-4 font-bold text-white min-w-[100px] bg-teal-600 text-center">1st Call</th>
              <th className="p-4 font-bold text-white min-w-[100px] bg-teal-600 text-center">2nd Call</th>
              <th className="p-4 font-bold text-white min-w-[100px] bg-teal-600 text-center">3rd Call</th>
              <th className="p-4 font-bold text-white min-w-[120px] bg-teal-600">Status</th>
              <th className="p-4 font-bold text-white min-w-[140px] bg-teal-600">Date Created</th>
              <th className="p-4 font-bold text-white text-center min-w-[160px] sticky top-0 bg-teal-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan={12} className="p-12 text-center text-gray-400 font-medium">No records found</td>
              </tr>
            ) : (
              filteredTasks.map((task, idx) => (
                <tr key={task.id} className="hover:bg-teal-50/30 transition-colors group">
                  <td className="p-4 text-center text-gray-400 text-sm sticky left-0 z-10 bg-white group-hover:bg-teal-50/30">{idx + 1}</td>
                  <td className="p-4 font-bold text-gray-900 sticky left-[50px] z-10 bg-white group-hover:bg-teal-50/30">
                    <div className="flex items-center gap-2">
                      <span>{task.name}</span>
                      <button onClick={() => toast.success(copyToClipboard(task.name))} className="text-gray-300 hover:text-teal-600"><Copy size={14}/></button>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <span>{task.phone}</span>
                      <button onClick={() => toast.success(copyToClipboard(task.phone))} className="text-gray-300 hover:text-teal-600"><Copy size={14}/></button>
                    </div>
                  </td>
                  <td className="p-4 text-sm text-gray-600">{task.district}</td>
                  <td className="p-4 text-sm text-gray-600">{task.asked_class_type || '-'}</td>
                  <td className="p-4 text-sm text-gray-600">{task.asked_package_type || '-'}</td>
                  <td className="p-4 text-center">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{task.first_call_date || 'N/A'}</span>
                      <span className={cn("text-xs font-semibold", task.first_call_status === 'Completed' ? 'text-green-600' : 'text-gray-500')}>{task.first_call_status}</span>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{task.second_call_date || 'N/A'}</span>
                      <span className={cn("text-xs font-semibold", task.second_call_status === 'Completed' ? 'text-green-600' : 'text-gray-500')}>{task.second_call_status}</span>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">{task.third_call_date || 'N/A'}</span>
                      <span className={cn("text-xs font-semibold", task.third_call_status === 'Completed' ? 'text-green-600' : 'text-gray-500')}>{task.third_call_status}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest",
                      task.status === 'Not Sure' && "bg-yellow-100 text-yellow-700",
                      task.status === 'Joined' && "bg-green-100 text-green-700 border border-green-200",
                      task.status === 'Not Join' && "bg-red-100 text-red-700"
                    )}>
                      {task.status}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-gray-400 italic">{formatDate(task.created_at)}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                        {task.status === 'Joined' ? (
                          <div className="flex items-center gap-2">
                             {undoingId === task.id ? (
                              <div className="flex items-center gap-1 animate-in zoom-in-95 duration-150">
                                <span className="text-[10px] font-black text-orange-600 uppercase mr-1">Undo?</span>
                                <button onClick={() => handleUndoJoin(task)} className="px-2 py-1 bg-orange-600 text-white text-[10px] font-black rounded uppercase">Yes</button>
                                <button onClick={() => setUndoingId(null)} className="px-2 py-1 bg-gray-200 text-gray-600 text-[10px] font-black rounded uppercase">No</button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-400 rounded-lg text-xs font-bold border border-gray-200">
                                   Joined <CheckCircle2 size={14} className="text-green-500"/>
                                </div>
                                <button 
                                  onClick={() => setUndoingId(task.id)}
                                  className="p-1.5 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors border border-transparent hover:border-orange-100"
                                  title="Undo Join (Delete Student Record)"
                                >
                                  <RotateCcw size={16} />
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <button 
                            onClick={() => navigate('/admin/student-form', { state: { lead: task } })}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold hover:bg-teal-700 active:scale-95 transition-all shadow-md shadow-teal-600/20"
                          >
                            Join <ChevronRight size={14}/>
                          </button>
                        )}
                      <button 
                        onClick={() => setEditingTask(task)}
                        className="p-2 text-gray-400 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                      >
                        <Edit size={18} />
                      </button>
                      {deletingId === task.id ? (
                        <div className="flex gap-1 animate-in zoom-in-95 duration-150">
                          <button onClick={() => handleDelete(task)} className="px-2 py-1 bg-red-600 text-white text-[10px] font-black rounded uppercase">Yes</button>
                          <button onClick={() => setDeletingId(null)} className="px-2 py-1 bg-gray-200 text-gray-600 text-[10px] font-black rounded uppercase">No</button>
                        </div>
                      ) : (
                        <button 
                          onClick={() => setDeletingId(task.id)}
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
  );
}
