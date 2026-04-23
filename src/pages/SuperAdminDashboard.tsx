import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';
import { 
  Copy, 
  Trash2, 
  MessageSquare, 
  Plus, 
  Save, 
  X, 
  Edit,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Users,
  Lock,
  Filter,
  Calendar,
  RotateCcw,
  Search,
  FileDown
} from 'lucide-react';
import { Issue, IssueType, User, AdminType, IssueStatus, ClassItem, PackageItem } from '../types';
import { cn, copyToClipboard, formatDate, exportToExcel } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

// --- FIXING VIEW ---
export function FixingView() {
  const [tokens, setTokens] = useState<Issue[]>([]);
  const [issueTypes, setIssueTypes] = useState<IssueType[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    issue: '',
    date: '',
    fixedDate: '',
    status: '',
    search: ''
  });

  useEffect(() => {
    fetchTokens();
    fetchIssueTypes();
    const subscription = supabase
      .channel('public:issue_all')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'issue' }, () => {
        fetchTokens();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const fetchTokens = async () => {
    const { data } = await supabase.from('issue').select('*').order('date', { ascending: false });
    if (data) setTokens(data as Issue[]);
    setLoading(false);
  };

  const fetchIssueTypes = async () => {
    const { data } = await supabase.from('issue_item').select('*').order('issue_type');
    if (data) setIssueTypes(data as IssueType[]);
  };

  const filteredTokens = tokens.filter(token => {
    const issueMatch = !filters.issue || token.issue === filters.issue;
    const statusMatch = !filters.status || token.status === filters.status;
    const dateMatch = !filters.date || (token.date && token.date.startsWith(filters.date));
    const fixedDateMatch = !filters.fixedDate || (token.fixed_date && token.fixed_date.startsWith(filters.fixedDate));
    
    const searchLower = filters.search.toLowerCase();
    const searchMatch = !filters.search || 
      token.name?.toLowerCase().includes(searchLower) || 
      token.phone?.includes(filters.search) || 
      token.pcaid?.toLowerCase().includes(searchLower) ||
      token.admin?.toLowerCase().includes(searchLower);

    return issueMatch && statusMatch && dateMatch && fixedDateMatch && searchMatch;
  });

  const handleExport = () => {
    if (filteredTokens.length === 0) {
      toast.error('No data to export');
      return;
    }

    const exportData = filteredTokens.map((t, index) => ({
      'No': index + 1,
      'Date': formatDate(t.date),
      'Issue': t.issue,
      'Note': t.note || '',
      'Phone': t.phone,
      'PCAID': t.pcaid,
      'Name': t.name,
      'Admin': t.admin,
      'Status': t.status,
      'Fixed Date': formatDate(t.fixed_date)
    }));

    exportToExcel(exportData, `Fixing_Report_${new Date().toISOString().split('T')[0]}`);
    toast.success('Excel file downloaded');
  };

  const handleStatusChange = async (tokenId: string, newStatus: IssueStatus) => {
    try {
      const updates: any = { status: newStatus };
      if (newStatus === 'Done') {
        updates.fixed_date = new Date().toISOString();
      } else {
        updates.fixed_date = null;
      }

      const { error } = await supabase
        .from('issue')
        .update(updates)
        .eq('id', tokenId);

      if (error) throw error;
      toast.success(`Status updated to ${newStatus}`);
      
      // Fast sync: update local state
      setTokens(prev => prev.map(t => 
        t.id === tokenId ? { ...t, ...updates } : t
      ));
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (tokenId: string) => {
    try {
      const { error } = await supabase.from('issue').delete().eq('id', tokenId);
      if (error) throw error;
      toast.success('Token deleted');
      setTokens(prev => prev.filter(t => t.id !== tokenId));
      setDeletingId(null);
    } catch (err) {
      toast.error('Failed to delete token');
    }
  };

  const handleWhatsApp = (token: Issue) => {
    const message = `${token.issue} is Fixed`;
    copyToClipboard(message);
    toast.success('WhatsApp message generated and copied!');
    window.open(`https://wa.me/${token.phone.replace(/\D/g,'')}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleCopyConfirmMessage = (token: Issue) => {
    const message = `${token.issue} is Fixed.✅`;
    copyToClipboard(message);
    toast.success('Confirmation message copied!');
  };

  if (loading) return <div className="space-y-4">...Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <h2 className="text-xl md:text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4">Fixing</h2>
        
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative group flex-1 md:flex-none">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:border-teal-600 outline-none w-full md:w-[200px]"
            />
          </div>

          <div className="relative group flex-1 md:flex-none">
            <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <select
              value={filters.issue}
              onChange={(e) => setFilters({ ...filters, issue: e.target.value })}
              className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:border-teal-600 outline-none appearance-none min-w-[120px] w-full"
            >
              <option value="">All Issues</option>
              {issueTypes.map(it => (
                <option key={it.id} value={it.issue_type}>{it.issue_type}</option>
              ))}
            </select>
          </div>

          <div className="relative group flex-1 md:flex-none">
            <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters({ ...filters, date: e.target.value })}
              className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:border-teal-600 outline-none w-full"
              title="Issue Date"
            />
          </div>

          <div className="relative group flex-1 md:flex-none">
            <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-teal-600/50" />
            <input
              type="date"
              value={filters.fixedDate}
              onChange={(e) => setFilters({ ...filters, fixedDate: e.target.value })}
              className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm focus:border-teal-600 outline-none w-full"
              title="Fixed Date"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:border-teal-600 outline-none transition-all min-w-[120px]"
          >
            <option value="">All Status</option>
            <option value="Pending">Pending</option>
            <option value="Progress">Progress</option>
            <option value="Done">Done</option>
          </select>

          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            title="Export to Excel"
          >
            <FileDown size={18} />
            <span className="hidden sm:inline">Export</span>
          </button>

          {(filters.issue || filters.date || filters.fixedDate || filters.status || filters.search) && (
            <button
              onClick={() => setFilters({ issue: '', date: '', fixedDate: '', status: '', search: '' })}
              className="p-2 text-gray-400 hover:text-red-500 transition-colors"
              title="Clear Filters"
            >
              <RotateCcw size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="max-h-[600px] overflow-auto bg-white rounded-2xl shadow-sm border border-gray-100 relative">
        <table className="w-full text-left border-collapse min-w-[1200px]">
          <thead className="sticky top-0 z-30">
            <tr className="bg-orange-200">
              <th className="p-4 font-bold text-gray-800 text-center sticky left-0 top-0 z-30 bg-orange-200 w-[60px]">No</th>
              <th className="p-4 font-bold text-gray-800 sticky left-[60px] top-0 z-30 bg-orange-200 w-[140px]">Date</th>
              <th className="p-4 font-bold text-gray-800 sticky left-[200px] top-0 z-30 bg-orange-200 min-w-[150px]">Issue</th>
              <th className="p-4 font-bold text-gray-800 sticky left-[350px] top-0 z-30 bg-orange-200 w-[140px]">Phone</th>
              <th className="p-4 font-bold text-gray-800 min-w-[200px] bg-orange-200 sticky top-0">Note</th>
              <th className="p-4 font-bold text-gray-800 min-w-[140px] bg-orange-200 sticky top-0">PCAID</th>
              <th className="p-4 font-bold text-gray-800 min-w-[160px] bg-orange-200 sticky top-0">Name</th>
              <th className="p-4 font-bold text-gray-800 min-w-[140px] bg-orange-200 sticky top-0">Admin</th>
              <th className="p-4 font-bold text-gray-800 min-w-[120px] bg-orange-200 sticky top-0">Status</th>
              <th className="p-4 font-bold text-gray-800 min-w-[140px] bg-orange-200 sticky top-0">Fixed Date</th>
              <th className="p-4 font-bold text-gray-800 text-center min-w-[120px] bg-orange-200 sticky top-0">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTokens.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-10 text-center text-gray-500 font-medium whitespace-nowrap">
                  {tokens.length === 0 ? "No tokens found" : "No results match your filters"}
                </td>
              </tr>
            ) : (
              filteredTokens.map((token, index) => (
              <tr key={token.id} className="border-t border-gray-100 hover:bg-orange-50/30 transition-colors group">
                <td className="p-4 text-center text-gray-500 sticky left-0 z-10 bg-white group-hover:bg-orange-50/30">{index + 1}</td>
                <td className="p-4 text-xs text-gray-400 capitalize whitespace-nowrap sticky left-[60px] z-10 bg-white group-hover:bg-orange-50/30">{formatDate(token.date)}</td>
                <td className="p-4 sticky left-[200px] z-10 bg-white group-hover:bg-orange-50/30 min-w-[150px]">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-medium text-gray-900">{token.issue}</span>
                    <button onClick={() => toast.success(copyToClipboard(token.issue, 'Issue'))} className="p-1 text-teal-600 hover:bg-teal-50 rounded">
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
                <td className="p-4 sticky left-[350px] z-10 bg-white group-hover:bg-orange-50/30 w-[140px]">
                   <div className="flex items-center gap-1">
                    <span className="text-sm font-mono text-gray-700">{token.phone}</span>
                    <button onClick={() => toast.success(copyToClipboard(token.phone, 'Phone'))} className="p-1 text-teal-600 hover:bg-teal-50 rounded">
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
                <td className="p-4 text-sm text-gray-600 min-w-[200px] max-w-[300px]" title={token.note || ''}>
                  <div className="flex items-center justify-between gap-1 overflow-hidden">
                    <span className="truncate">{token.note || '-'}</span>
                    {token.note && (
                      <button onClick={() => toast.success(copyToClipboard(token.note!, 'Note'))} className="p-1 text-teal-600 hover:bg-teal-50 rounded shrink-0">
                        <Copy size={14} />
                      </button>
                    )}
                  </div>
                </td>
                <td className="p-4 min-w-[140px]">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-mono text-gray-700">{token.pcaid}</span>
                    <button onClick={() => toast.success(copyToClipboard(token.pcaid, 'PCAID'))} className="p-1 text-teal-600 hover:bg-teal-50 rounded">
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
                <td className="p-4 min-w-[160px]">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-medium text-gray-900">{token.name}</span>
                    <button onClick={() => toast.success(copyToClipboard(token.name, 'Name'))} className="p-1 text-teal-600 hover:bg-teal-50 rounded">
                      <Copy size={14} />
                    </button>
                  </div>
                </td>
                <td className="p-4 text-sm font-semibold text-teal-700 uppercase min-w-[140px]">{token.admin}</td>
                <td className="p-4 min-w-[120px]">
                  <select
                    value={token.status}
                    onChange={(e) => handleStatusChange(token.id, e.target.value as IssueStatus)}
                    className={cn(
                      "px-2 py-1 rounded-md text-xs font-bold uppercase focus:ring-2 focus:ring-teal-200 outline-none cursor-pointer",
                      token.status === 'Pending' && "bg-yellow-100 text-yellow-700",
                      token.status === 'Progress' && "bg-blue-100 text-blue-700",
                      token.status === 'Done' && "bg-green-100 text-green-700"
                    )}
                  >
                    <option value="Pending">Pending</option>
                    <option value="Progress">Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </td>
                <td className="p-4 text-xs text-gray-400 capitalize whitespace-nowrap min-w-[140px]">{formatDate(token.fixed_date)}</td>
                <td className="p-4 text-center min-w-[120px]">
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => handleWhatsApp(token)} className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors" title="WhatsApp Message">
                      <MessageSquare size={18} />
                    </button>
                    <button onClick={() => handleCopyConfirmMessage(token)} className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Copy Finished Message">
                      <Copy size={18} />
                    </button>
                    {deletingId === token.id ? (
                      <div className="flex gap-1 animate-in fade-in zoom-in-95 duration-200">
                        <button onClick={() => handleDelete(token.id)} className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded uppercase">Del</button>
                        <button onClick={() => setDeletingId(null)} className="px-2 py-1 bg-gray-200 text-gray-700 text-[10px] font-bold rounded uppercase">No</button>
                      </div>
                    ) : (
                      <button onClick={() => setDeletingId(token.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- ITEM VIEW ---
export function ItemsView() {
  const [issueItems, setIssueItems] = useState<IssueType[]>([]);
  const [classItems, setClassItems] = useState<ClassItem[]>([]);
  const [packageItems, setPackageItems] = useState<PackageItem[]>([]);
  
  const [newValues, setNewValues] = useState({ issue: '', class: '', package: '' });
  const [editing, setEditing] = useState<{ type: string; id: string; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchIssueItems();
    fetchClassItems();
    fetchPackageItems();
  }, []);

  const fetchIssueItems = async () => {
    const { data } = await supabase.from('issue_item').select('*').order('issue_type');
    if (data) setIssueItems(data as IssueType[]);
  };

  const fetchClassItems = async () => {
    const { data } = await supabase.from('class_item').select('*').order('class_type');
    if (data) setClassItems(data as ClassItem[]);
  };

  const fetchPackageItems = async () => {
    const { data } = await supabase.from('package_item').select('*').order('package_type');
    if (data) setPackageItems(data as PackageItem[]);
  };

  const handleAdd = async (type: 'issue' | 'class' | 'package') => {
    const val = newValues[type];
    if (!val) return;
    setLoading(true);
    try {
      const table = type === 'issue' ? 'issue_item' : type === 'class' ? 'class_item' : 'package_item';
      const col = type === 'issue' ? 'issue_type' : type === 'class' ? 'class_type' : 'package_type';
      const { data, error } = await supabase.from(table).insert({ [col]: val }).select().single();
      if (error) throw error;
      toast.success(`New ${type} type added`);
      setNewValues({ ...newValues, [type]: '' });
      
      // Fast sync: update local state immediately
      if (type === 'issue') {
        setIssueItems(prev => [...prev, data as IssueType].sort((a, b) => a.issue_type.localeCompare(b.issue_type)));
      } else if (type === 'class') {
        setClassItems(prev => [...prev, data as ClassItem].sort((a, b) => a.class_type.localeCompare(b.class_type)));
      } else {
        setPackageItems(prev => [...prev, data as PackageItem].sort((a, b) => a.package_type.localeCompare(b.package_type)));
      }
    } catch (err) {
      toast.error('Failed to add item');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      const table = editing.type === 'issue' ? 'issue_item' : editing.type === 'class' ? 'class_item' : 'package_item';
      const col = editing.type === 'issue' ? 'issue_type' : editing.type === 'class' ? 'class_type' : 'package_type';
      const { error } = await supabase.from(table).update({ [col]: editing.text }).eq('id', editing.id);
      if (error) throw error;
      toast.success('Updated successfully');
      
      // Fast sync
      if (editing.type === 'issue') {
        setIssueItems(prev => prev.map(i => i.id === editing.id ? { ...i, issue_type: editing.text } : i));
      } else if (editing.type === 'class') {
        setClassItems(prev => prev.map(c => c.id === editing.id ? { ...c, class_type: editing.text } : c));
      } else {
        setPackageItems(prev => prev.map(p => p.id === editing.id ? { ...p, package_type: editing.text } : p));
      }
      setEditing(null);
    } catch (err) {
      toast.error('Failed to update');
    }
  };

  const handleDelete = async (type: string, id: string) => {
    try {
      const table = type === 'issue' ? 'issue_item' : type === 'class' ? 'class_item' : 'package_item';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      toast.success('Deleted successfully');
      if (type === 'issue') setIssueItems(prev => prev.filter(i => i.id !== id));
      else if (type === 'class') setClassItems(prev => prev.filter(c => c.id !== id));
      else setPackageItems(prev => prev.filter(p => p.id !== id));
    } catch (err) {
      toast.error('Failed to delete');
    }
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4">Management Items</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <ItemList 
          title="Issue Types" 
          type="issue" 
          items={issueItems} 
          col="issue_type" 
          placeholder="New Issue..." 
          newValues={newValues}
          setNewValues={setNewValues}
          handleAdd={handleAdd}
          editing={editing}
          setEditing={setEditing}
          handleUpdate={handleUpdate}
          handleDelete={handleDelete}
          loading={loading}
        />
        <ItemList 
          title="Class Types" 
          type="class" 
          items={classItems} 
          col="class_type" 
          placeholder="New Class..." 
          newValues={newValues}
          setNewValues={setNewValues}
          handleAdd={handleAdd}
          editing={editing}
          setEditing={setEditing}
          handleUpdate={handleUpdate}
          handleDelete={handleDelete}
          loading={loading}
        />
        <ItemList 
          title="Package Types" 
          type="package" 
          items={packageItems} 
          col="package_type" 
          placeholder="New Package..." 
          newValues={newValues}
          setNewValues={setNewValues}
          handleAdd={handleAdd}
          editing={editing}
          setEditing={setEditing}
          handleUpdate={handleUpdate}
          handleDelete={handleDelete}
          loading={loading}
        />
      </div>
    </div>
  );
}

function ItemList({ 
  title, 
  type, 
  items, 
  col, 
  placeholder,
  newValues,
  setNewValues,
  handleAdd,
  editing,
  setEditing,
  handleUpdate,
  handleDelete,
  loading
}: { 
  title: string; 
  type: 'issue' | 'class' | 'package'; 
  items: any[]; 
  col: string; 
  placeholder: string;
  newValues: any;
  setNewValues: (val: any) => void;
  handleAdd: (type: 'issue' | 'class' | 'package') => void;
  editing: any;
  setEditing: (val: any) => void;
  handleUpdate: () => void;
  handleDelete: (type: string, id: string) => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-4 flex flex-col h-full">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-black text-gray-400 uppercase tracking-widest">{title}</label>
        <div className="relative group">
          <input
            value={newValues[type]}
            onChange={(e) => setNewValues({ ...newValues, [type]: e.target.value })}
            className="w-full pl-4 pr-12 py-2 bg-white border-2 border-gray-100 rounded-xl focus:border-teal-600 outline-none transition-all placeholder:text-gray-300"
            placeholder={placeholder}
          />
          <button 
            onClick={() => handleAdd(type)} 
            disabled={loading}
            className="absolute right-1 top-1 bottom-1 w-10 flex items-center justify-center bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50 transition-all active:scale-90"
          >
            <Plus size={20}/>
          </button>
        </div>
      </div>
      
      <div className="flex-1 overflow-auto max-h-[400px] pr-2 scrollbar-thin scrollbar-thumb-gray-200">
        <div className="space-y-2">
          {items.map(item => (
            <div key={item.id} className="group p-3 bg-white border border-gray-100 rounded-xl hover:border-teal-200 hover:shadow-sm transition-all flex items-center justify-between">
              {editing?.type === type && editing?.id === item.id ? (
                <div className="flex-1 flex gap-2">
                  <input 
                    value={editing.text}
                    onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                    className="flex-1 px-2 py-1 border-b-2 border-teal-600 outline-none text-sm"
                    autoFocus
                  />
                  <button onClick={handleUpdate} className="text-green-600"><CheckCircle2 size={18}/></button>
                  <button onClick={() => setEditing(null)} className="text-red-400"><X size={18}/></button>
                </div>
              ) : (
                <>
                  <span className="text-sm font-semibold text-gray-700 truncate mr-2">{item[col]}</span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => setEditing({ type, id: item.id, text: item[col] })} className="p-1.5 text-gray-300 hover:text-teal-600 hover:bg-teal-50 rounded-lg">
                      <Edit size={16}/>
                    </button>
                    <button onClick={() => handleDelete(type, item.id)} className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg">
                      <Trash2 size={16}/>
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
          {items.length === 0 && (
            <div className="py-12 border-2 border-dashed border-gray-50 rounded-2xl flex flex-col items-center justify-center text-gray-300">
              <Plus size={32} className="mb-2 opacity-20"/>
              <p className="text-xs font-bold uppercase tracking-widest">No Items</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- SIGNUP VIEW ---
export function SignupView() {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    admin_type: 'admin' as AdminType
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.password) {
      toast.error('All fields are required');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('user').insert({
        ...formData,
        joined_date: new Date().toISOString()
      });

      if (error) {
        if (error.code === '23505') throw new Error('Username already exists');
        throw error;
      }

      toast.success('Account created successfully!');
      setFormData({ username: '', password: '', admin_type: 'admin' });
    } catch (err: any) {
      toast.error(err.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      <div className="flex items-center justify-between mb-8 border-l-4 border-teal-600 pl-4">
        <h2 className="text-2xl font-bold text-gray-900">Signup</h2>
        <div className="w-12 h-12 rounded-full border-4 border-gray-900 flex items-center justify-center">
            <UserPlus size={24} className="text-gray-900" />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 bg-white p-6 md:p-10 rounded-3xl shadow-sm border border-gray-100">
        <div className="space-y-6">
          <div className="flex flex-col md:grid md:grid-cols-[140px_1fr] md:items-center gap-2 md:gap-6">
            <label className="text-xl md:text-2xl font-bold text-gray-800">Username</label>
            <input
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              className="block w-full px-6 py-4 bg-white border-4 border-gray-900 rounded-full text-lg md:text-xl focus:outline-none focus:ring-4 focus:ring-teal-100"
              placeholder="Enter username"
            />
          </div>

          <div className="flex flex-col md:grid md:grid-cols-[140px_1fr] md:items-center gap-2 md:gap-6">
            <label className="text-xl md:text-2xl font-bold text-gray-800">Password</label>
            <div className="relative group">
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="block w-full px-6 py-4 pr-16 bg-white border-4 border-gray-900 rounded-full text-lg md:text-xl focus:outline-none focus:ring-4 focus:ring-teal-100"
                placeholder="Enter password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-6 flex items-center text-teal-700 hover:text-teal-800"
              >
                {showPassword ? <EyeOff size={28} /> : <Eye size={28} />}
              </button>
            </div>
          </div>

          <div className="flex flex-col md:grid md:grid-cols-[140px_1fr] md:items-center gap-2 md:gap-6">
            <label className="text-xl md:text-2xl font-bold text-gray-800">Admin Type</label>
            <select
              value={formData.admin_type}
              onChange={(e) => setFormData({ ...formData, admin_type: e.target.value as AdminType })}
              className="block w-full px-6 py-4 bg-white border-4 border-gray-900 rounded-full text-lg md:text-xl focus:outline-none focus:ring-4 focus:ring-teal-100 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2214%22%20height%3D%2214%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22currentColor%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M6%209l6%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[length:24px_24px] bg-[right_1.5rem_center] bg-no-repeat"
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-5 bg-teal-600 hover:bg-teal-700 text-white text-xl md:text-2xl font-bold rounded-full transition-all shadow-lg hover:shadow-teal-900/10 disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Signup'}
        </button>
      </form>
    </div>
  );
}

// --- ADMINS LIST VIEW ---
export function AdminsView() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [showEditPassword, setShowEditPassword] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const { data } = await supabase.from('user').select('*').order('joined_date', { ascending: false });
    if (data) setUsers(data as User[]);
    setLoading(false);
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      const { error } = await supabase.from('user').delete().eq('id', userId);
      if (error) throw error;
      toast.success('Admin account deleted');
      setUsers(prev => prev.filter(u => u.id !== userId));
      setDeletingId(null);
    } catch (err: any) {
      toast.error('Failed to delete account');
    }
  };

  const handleUpdateUser = async () => {
    if (!editingUser) return;
    try {
      const { error } = await supabase
        .from('user')
        .update({
          username: editingUser.username,
          password: editingUser.password,
          admin_type: editingUser.admin_type
        })
        .eq('id', editingUser.id);
      
      if (error) throw error;
      toast.success('Admin profile updated');
      setUsers(prev => prev.map(u => u.id === editingUser.id ? editingUser : u));
      setEditingUser(null);
    } catch (err: any) {
      toast.error('Failed to update admin');
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent"></div>
    </div>
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4">Admins List</h2>
      <div className="overflow-x-auto bg-white rounded-2xl shadow-sm border border-gray-100">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-orange-200">
              <th className="p-4 font-bold text-gray-800 text-center">No</th>
              <th className="p-4 font-bold text-gray-800">Username</th>
              <th className="p-4 font-bold text-gray-800">Role</th>
              <th className="p-4 font-bold text-gray-800">Joined Date</th>
              <th className="p-4 font-bold text-gray-800">Password</th>
              <th className="p-4 font-bold text-gray-800 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((userItem, index) => (
              <tr key={userItem.id} className="border-t border-gray-100 hover:bg-orange-50/30 transition-colors">
                <td className="p-4 text-center text-gray-500">{index + 1}</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{userItem.username}</span>
                    {userItem.admin_type === 'super_admin' && (
                      <ShieldCheck size={16} className="text-teal-600" />
                    )}
                  </div>
                </td>
                <td className="p-4">
                  <span className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                    userItem.admin_type === 'super_admin' ? "bg-teal-100 text-teal-700" : "bg-gray-100 text-gray-700"
                  )}>
                    {userItem.admin_type.replace('_', ' ')}
                  </span>
                </td>
                <td className="p-4 text-xs text-gray-500 whitespace-nowrap">{formatDate(userItem.joined_date)}</td>
                <td className="p-4 font-mono text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>{userItem.password}</span>
                    <button 
                      onClick={() => {
                        const text = `username: ${userItem.username}\npassword: ${userItem.password}`;
                        toast.success(copyToClipboard(text, 'Admin credentials'));
                      }}
                      className="p-1 text-teal-600 hover:bg-teal-50 rounded transition-colors"
                      title="Copy credentials"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                </td>
                <td className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button 
                      onClick={() => {
                        setEditingUser(userItem);
                        setShowEditPassword(false);
                      }}
                      className="p-2 text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                      title="Edit Admin"
                    >
                      <Edit size={18} />
                    </button>
                    {deletingId === userItem.id ? (
                      <div className="flex gap-1 animate-in fade-in zoom-in-95 duration-200">
                        <button onClick={() => handleDeleteUser(userItem.id)} className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded uppercase">Del</button>
                        <button onClick={() => setDeletingId(null)} className="px-2 py-1 bg-gray-200 text-gray-700 text-[10px] font-bold rounded uppercase">No</button>
                      </div>
                    ) : (
                      <button 
                        onClick={() => setDeletingId(userItem.id)} 
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" 
                        title="Delete Admin"
                        disabled={users.length <= 1 && userItem.admin_type === 'super_admin'}
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Admin Edit Modal */}
      <AnimatePresence>
        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingUser(null)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-gray-900 border-l-4 border-teal-600 pl-4">Edit Admin</h3>
                <button onClick={() => setEditingUser(null)} className="p-2 hover:bg-gray-100 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Username</label>
                  <input
                    type="text"
                    value={editingUser.username}
                    onChange={(e) => setEditingUser({ ...editingUser, username: e.target.value })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-teal-600 outline-none transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Password</label>
                  <div className="relative">
                    <input
                      type={showEditPassword ? "text" : "password"}
                      value={editingUser.password}
                      onChange={(e) => setEditingUser({ ...editingUser, password: e.target.value })}
                      className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-teal-600 outline-none transition-all pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-teal-600 hover:text-teal-700"
                    >
                      {showEditPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-700">Admin Role</label>
                  <select
                    value={editingUser.admin_type}
                    onChange={(e) => setEditingUser({ ...editingUser, admin_type: e.target.value as AdminType })}
                    className="w-full px-4 py-3 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:border-teal-600 outline-none transition-all appearance-none"
                  >
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    onClick={() => setEditingUser(null)}
                    className="flex-1 py-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-full transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleUpdateUser}
                    className="flex-1 py-4 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-full transition-all shadow-lg shadow-teal-600/20"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
