import {
  ArrowRight, Bell, Briefcase, Building2, Calendar, ChartNoAxesColumnIncreasing,
  Check, ChevronDown, ChevronsUpDown, CircleAlert, CircleCheck, CircleCheckBig, Cpu,
  Download, FileCheck, FileText, Inbox, Info, Layers, ListFilter, Mail, MailCheck,
  Menu, MessageSquare, Monitor, Pencil, Phone, PhoneCall, Plus, RotateCcw, Search,
  SearchX, Send, Shield, Sparkles, SquareCheckBig, Target, Trash2, TrendingUp,
  TriangleAlert, Upload, UserPlus, Users, X, createElement,
} from 'lucide';

const icons = {
  'alert-circle': CircleAlert,
  'alert-triangle': TriangleAlert,
  'arrow-right': ArrowRight,
  'bar-chart-2': ChartNoAxesColumnIncreasing,
  bell: Bell,
  briefcase: Briefcase,
  'building-2': Building2,
  calendar: Calendar,
  check: Check,
  'check-circle': CircleCheckBig,
  'check-circle-2': CircleCheck,
  'check-square': SquareCheckBig,
  'chevron-down': ChevronDown,
  'chevrons-up-down': ChevronsUpDown,
  cpu: Cpu,
  download: Download,
  'file-check': FileCheck,
  'file-text': FileText,
  inbox: Inbox,
  info: Info,
  layers: Layers,
  'list-filter': ListFilter,
  mail: Mail,
  'mail-check': MailCheck,
  menu: Menu,
  'message-square': MessageSquare,
  monitor: Monitor,
  pencil: Pencil,
  phone: Phone,
  'phone-call': PhoneCall,
  plus: Plus,
  'rotate-ccw': RotateCcw,
  search: Search,
  'search-x': SearchX,
  send: Send,
  shield: Shield,
  sparkles: Sparkles,
  target: Target,
  'trash-2': Trash2,
  'trending-up': TrendingUp,
  upload: Upload,
  'user-plus': UserPlus,
  users: Users,
  x: X,
};

export function renderIcons(root = document) {
  for (const placeholder of root.querySelectorAll('i[data-lucide]')) {
    const icon = icons[placeholder.dataset.lucide];
    if (!icon) continue;
    const svg = createElement(icon);
    svg.setAttribute('class', placeholder.className);
    svg.setAttribute('aria-hidden', 'true');
    placeholder.replaceWith(svg);
  }
}
