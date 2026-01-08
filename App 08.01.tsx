
import React, { useState, useMemo, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import DataTable from './components/DataTable';

import { ViewType, Beneficiary, Course, Teacher, Room, Enrollment } from './types';
import {
    MOCK_BENEFICIARIES,
    MOCK_COURSES,
    MOCK_TEACHERS,
    MOCK_ROOMS
} from './constants';
import { generateManagementReport } from './services/geminiService';
import {
    Plus, BrainCircuit, Loader2, FileBarChart, Calendar, X, Info,
    MoreVertical, Edit3, Eye, Trash2, Users, BookOpen,
    Clock, Users2, Building2, Save,
    UserPlus, CheckCircle, AlertCircle, Timer, DoorOpen,
    Layout, Layers, Monitor, AlertTriangle, User, CreditCard, Phone, Baby, Sun, Sunset, Moon,
    GraduationCap, Briefcase, Wrench, ShieldAlert, ChevronDown, Activity, Search,
    History, ScrollText, Award, MapPin, ChevronUp, Minus, ListChecks, CheckSquare, Square, Printer, LayoutList, Trophy, Star, ChevronRight
} from 'lucide-react';

const COURSE_CATEGORIES = ['Inclusão digital', 'Diversos', 'Gastronomia', 'Robótica'];

const App: React.FC = () => {
    const [currentTime, setCurrentTime] = useState(new Date());
    const [currentView, setCurrentView] = useState<ViewType>('inicio');
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    // Persistence Logic
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>(() => {
        const saved = localStorage.getItem('mi_beneficiaries');
        if (saved) {
            const parsed = JSON.parse(saved);
            // Migration: Ensure enrollments array exists
            return parsed.map((b: any) => ({
                ...b,
                enrollments: b.enrollments || (b.courseId ? [{ courseId: b.courseId, startDate: new Date().toISOString().split('T')[0], status: 'Cursando' }] : [])
            }));
        }
        return MOCK_BENEFICIARIES;
    });

    const [courses, setCourses] = useState<Course[]>(() => {
        const saved = localStorage.getItem('mi_courses');
        return saved ? JSON.parse(saved) : MOCK_COURSES;
    });



    const [rooms, setRooms] = useState<Room[]>(() => {
        const saved = localStorage.getItem('mi_rooms');
        return saved ? JSON.parse(saved) : MOCK_ROOMS;
    });

    // const [candidates, setCandidates] = useState<Candidate[]>... Removed


    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        localStorage.setItem('mi_beneficiaries', JSON.stringify(beneficiaries));
    }, [beneficiaries]);

    useEffect(() => {
        localStorage.setItem('mi_courses', JSON.stringify(courses));
    }, [courses]);

    useEffect(() => {
        localStorage.setItem('mi_rooms', JSON.stringify(rooms));
    }, [rooms]);

    // Persistence Removed


    // One-time Migration: Standardize Vacancies
    useEffect(() => {
        const migratedCallback = () => {
            setCourses(prev => {
                let hasChanges = false;
                const updated = prev.map(c => {
                    const target = c.category === 'Inclusão digital' ? 30 : 20;
                    // Only update if current vacancy is different AND it matches the old unchecked pattern (or just overwrite as requested)
                    // User said "modifica as turmas já criadas com essa sistematica" -> implies force update.
                    if (c.vacancies !== target) {
                        hasChanges = true;
                        return { ...c, vacancies: target };
                    }
                    return c;
                });
                return hasChanges ? updated : prev;
            });
        };
        // We wrap in timeout to ensure initial load is done if any async (though safe here)
        // Actually simpler: just run it once on mount.
        migratedCallback();
    }, []); // Run once on mount

    const [filterCategory, setFilterCategory] = useState('');
    const [filterShift, setFilterShift] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterExecutor, setFilterExecutor] = useState('');
    const [filterMonth, setFilterMonth] = useState('');
    const [searchBeneficiary, setSearchBeneficiary] = useState('');
    const [searchCourse, setSearchCourse] = useState('');

    const [report, setReport] = useState<string | null>(null);
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);

    // Course Modal States
    const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
    const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
    const [conflictError, setConflictError] = useState<string | null>(null);
    const [newCourse, setNewCourse] = useState<Partial<Course>>({
        daysOfWeek: [],
        category: '',
        executor: '',
        status: 'Aguardando inscrições',
        teacher: ''
    });

    // Beneficiary Modal States
    const [isBeneficiaryModalOpen, setIsBeneficiaryModalOpen] = useState(false);
    const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<string | null>(null);
    const [newBeneficiary, setNewBeneficiary] = useState<Partial<Beneficiary>>({
        status: 'Titular',
        gender: 'Prefiro não informar',
        score: 0,
        benefits: { cearaSemFome: false, maisInfancia: false, bolsaFamilia: false },
        pcd: false,
        firstCourse: false,
        education: 'Analfabeto',
        childrenCount: 0,
        childrenActivity: false,
        kitCourse: false,
        desiredCourseId: '' // Temporary field for selection
    });

    // State for filtering ranking by course
    const [rankingCourseFilter, setRankingCourseFilter] = useState('');

    const [showPreSelection, setShowPreSelection] = useState(false);
    const [showRanking, setShowRanking] = useState(false); // For table view



    const calculateBeneficiaryScore = (b: Partial<Beneficiary>) => {
        let score = 0;
        // Benefits
        if (b.benefits?.cearaSemFome) score += 200;
        if (b.benefits?.maisInfancia) score += 200;
        // PCD
        if (b.pcd) score += 40;
        // First Course
        if (b.firstCourse) score += 30;
        // Education
        switch (b.education) {
            case 'Analfabeto': score += 15; break;
            case 'Fundamental I (1-5)': score += 10; break;
            case 'Fundamental II (6-9)': score += 5; break;
            case 'Fundamental Completo': score += 4; break;
            case 'Médio Incompleto': score += 2; break;
            case 'Médio Completo': score += 1; break;
        }
        // Children
        score += (b.childrenCount || 0) * 5;
        // Children Activity
        if (b.childrenActivity) score += 2;
        // Kit Course (No = +2)
        if (b.kitCourse === false) score += 2;

        return score;
    };

    const compareBeneficiaries = (a: Beneficiary, b: Beneficiary) => {
        // 1. Score (Highest first)
        const scoreDiff = (b.score || 0) - (a.score || 0);
        if (scoreDiff !== 0) return scoreDiff;

        // 2. Age (Oldest first) -> BirthDate Ascending
        if (!a.birthDate) return 1;
        if (!b.birthDate) return -1;
        return a.birthDate.localeCompare(b.birthDate);
    };

    // History Modal State
    const [beneficiaryError, setBeneficiaryError] = useState<string | null>(null);
    const [duplicateBeneficiary, setDuplicateBeneficiary] = useState<Beneficiary | null>(null);
    const [cpfCheckStatus, setCpfCheckStatus] = useState<'idle' | 'checking' | 'found' | 'notFound'>('idle');
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [selectedBeneficiaryForHistory, setSelectedBeneficiaryForHistory] = useState<Beneficiary | null>(null);

    // Enrollment Modal State
    const [isEnrollmentModalOpen, setIsEnrollmentModalOpen] = useState(false);
    const [selectedBeneficiaryForEnrollment, setSelectedBeneficiaryForEnrollment] = useState<Beneficiary | null>(null);
    const [newEnrollment, setNewEnrollment] = useState<Partial<Enrollment>>({ status: 'Cursando' });

    const [editingRoom, setEditingRoom] = useState<Room | null>(null);
    const [viewingRoomObs, setViewingRoomObs] = useState<Room | null>(null);
    const [activeRoomMenuId, setActiveRoomMenuId] = useState<string | null>(null);
    const [expandedRoomCourses, setExpandedRoomCourses] = useState<Record<string, boolean>>({});

    const toggleRoomCourses = (roomId: string) => {
        setExpandedRoomCourses(prev => ({ ...prev, [roomId]: !prev[roomId] }));
    };

    // Course Student List Modal State
    const [isStudentListModalOpen, setIsStudentListModalOpen] = useState(false);
    const [selectedCourseForStudents, setSelectedCourseForStudents] = useState<Course | null>(null);
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

    const handleToggleSelectStudent = (studentId: string) => {
        setSelectedStudentIds(prev =>
            prev.includes(studentId) ? prev.filter(id => id !== studentId) : [...prev, studentId]
        );
    };

    const handleSelectAllStudents = (students: Beneficiary[]) => {
        if (selectedStudentIds.length === students.length) {
            setSelectedStudentIds([]);
        } else {
            setSelectedStudentIds(students.map(s => s.id));
        }
    };

    const handleBulkStatusChange = (newStatus: 'Cursando' | 'Concluído' | 'Desistente') => {
        if (!selectedCourseForStudents) return;
        setBeneficiaries(prev => prev.map(b => {
            if (selectedStudentIds.includes(b.id)) {
                return {
                    ...b,
                    enrollments: b.enrollments.map(e =>
                        e.courseId === selectedCourseForStudents.id ? { ...e, status: newStatus } : e
                    )
                };
            }
            return b;
        }));
        setSelectedStudentIds([]);
    };

    const handleBulkRemoveStore = () => {
        if (!selectedCourseForStudents) return;
        if (window.confirm(`Tem certeza que deseja remover ${selectedStudentIds.length} alunos desta turma?`)) {
            setBeneficiaries(prev => prev.map(b => {
                if (selectedStudentIds.includes(b.id)) {
                    return {
                        ...b,
                        enrollments: b.enrollments.filter(e => e.courseId !== selectedCourseForStudents.id)
                    };
                }
                return b;
            }));
            setSelectedStudentIds([]);
        }
    };

    const [selectedCourseForMarketing, setSelectedCourseForMarketing] = useState<string>('');
    const [marketingData, setMarketingData] = useState({
        headline: 'VENHA APRENDER CONOSCO!',
        subheadline: 'Inscrições Abertas para Novas Turmas',
        benefits: '• Certificado Gratuito\n• Material Incluso\n• Lanche',
        callToAction: 'Garanta sua vaga na recepção do Complexo Social!'
    });

    const [activeReportTab, setActiveReportTab] = useState<'inicial' | 'mensal' | 'anual' | 'ia'>('inicial');
    const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
    const [filterActiveInMonth, setFilterActiveInMonth] = useState(false);

    // Dashboard Interactivity State
    const [isDashboardModalOpen, setIsDashboardModalOpen] = useState(false);
    const [dashboardModalData, setDashboardModalData] = useState<{
        title: string;
        items: Array<{ id: string; mainText: string; subText?: string; status?: string; clickAction?: string; courseId?: string }>;
        type: 'course' | 'beneficiary';
        printList?: Beneficiary[];
    } | null>(null);

    const [expandedBeneficiaryId, setExpandedBeneficiaryId] = useState<string | null>(null);

    // Selection & Ranking State
    // OLD Selection State (Can be removed or repurposed if needed, but keeping isolated for new flow)
    // const [selectionCourseId, setSelectionCourseId] = useState<string>(''); 
    // const [selectionCriteria, setSelectionCriteria] ...



    // Google Places & ViaCEP Integration
    useEffect(() => {
        if (!isBeneficiaryModalOpen) return;

        const loadGoogleMapsScript = (callback: () => void) => {
            const existingScript = document.getElementById('google-maps-script');
            if (existingScript) {
                callback();
                return;
            }
            const script = document.createElement('script');
            script.id = 'google-maps-script';

            // Use Environment Variable for Security
            const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'YOUR_API_KEY';

            script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
            script.async = true;
            script.defer = true;
            script.onload = () => callback();
            document.head.appendChild(script);
        };

        const initAutocomplete = () => {
            // Small delay to ensure modal DOM is ready
            setTimeout(() => {
                const cepInput = document.getElementById('cep') as HTMLInputElement;
                if (!cepInput) return;

                // ViaCEP Function (Fallback)
                const fetchViaCEP = async (cep: string) => {
                    const cleanCep = cep.replace(/\D/g, '');
                    if (cleanCep.length === 8) {
                        try {
                            const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
                            if (!response.ok) throw new Error('Erro na conexão com ViaCEP');

                            const data = await response.json();
                            if (data.erro) {
                                console.warn("CEP não encontrado no ViaCEP.");
                                return;
                            }

                            setNewBeneficiary(prev => ({
                                ...prev,
                                zipCode: data.cep,
                                address: data.logradouro,
                                neighborhood: data.bairro,
                                city: data.localidade,
                                state: data.uf
                            }));
                        } catch (error) {
                            console.error("Erro ao buscar CEP (Fallback):", error);
                            // Optional: User feedback could be added here
                        }
                    }
                };

                // Google Autocomplete Removed from CEP field to prevent input errors.
                // Logic relying solely on ViaCEP for better UX.

                // Hybrid Logic: Trigger ViaCEP immediately on Input when 8 digits are typed
                const handleInput = (e: Event) => {
                    const val = (e.target as HTMLInputElement).value;
                    const nums = val.replace(/\D/g, '');
                    if (nums.length === 8) {
                        fetchViaCEP(nums);
                    }
                };

                cepInput.addEventListener('input', handleInput);

                // Cleanup listener on unmount/re-run
                return () => {
                    cepInput.removeEventListener('input', handleInput);
                };
                // Note: Removing the listener might be tricky if not stored, 
                // but given the modal lifecycle, it's acceptable for this prototype.
            }, 500);
        };

        loadGoogleMapsScript(initAutocomplete);
    }, [isBeneficiaryModalOpen]);

    // Old logic removed to prevent conflicts with new Candidate flow


    const generateWhatsappText = (course: Course) => {
        return `🚀 *NOVA TURMA DE ${course.name.toUpperCase()}* 🚀

${marketingData.headline}

📅 *Início:* ${course.startDate ? formatDate(course.startDate) : 'A definir'}
⏰ *Horário:* ${course.schedule}
📍 *Local:* Complexo Social Mais Infância João XXIII
📝 *Vagas:* ${course.vacancies} disponíveis

✨ *O que você vai ter:*
${marketingData.benefits}

⚠ ${marketingData.callToAction}

ℹ Mais informações: (85) 99999-0000`;
    };

    const calculateShift = (schedule: string): Course['shift'] => {
        if (!schedule) return 'Manhã';
        const match = schedule.match(/(\d{1,2}):(\d{2})/);
        if (!match) return 'Manhã';
        const hour = parseInt(match[1], 10);
        if (hour < 12) return 'Manhã';
        if (hour < 18) return 'Tarde';
        return 'Noite';
    };

    const handleQuickUpdateCourse = (id: string, field: keyof Course, value: any) => {
        setCourses(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
    };

    const handleQuickUpdateBeneficiary = (id: string, field: keyof Beneficiary, value: any) => {
        setBeneficiaries(prev => prev.map(b => b.id === id ? { ...b, [field]: value } : b));
    };

    const handleToggleCertification = (courseId: string) => {
        setCourses(prev => prev.map(c => {
            if (c.id === courseId) {
                if (c.status === 'Certificado') {
                    return { ...c, status: c.previousStatus || 'Concluido', previousStatus: undefined };
                } else {
                    return { ...c, status: 'Certificado', previousStatus: c.status };
                }
            }
            return c;
        }));
    };

    const stats = useMemo(() => {
        const activeCourseIds = courses
            .filter(c => c.status === 'Em andamento')
            .map(c => c.id);

        const activeBeneficiariesList = beneficiaries.filter(b =>
            b.status === 'Aluno' &&
            b.enrollments.some(e => e.status === 'Cursando')
        );

        const displayTotalBeneficiaries = activeBeneficiariesList.length;
        const totalEducators = new Set(courses.map(c => c.teacher).filter(Boolean)).size;
        const workshopsCount = courses.filter(c => c.category.toLowerCase().includes('oficina') || c.category.toLowerCase().includes('artes')).length;

        const totalVagasAtivas = courses
            .filter(c => c.status === 'Em andamento')
            .reduce((acc, c) => acc + c.vacancies, 0);

        const occupancyReal = totalVagasAtivas > 0
            ? Math.round((activeBeneficiariesList.length / totalVagasAtivas) * 100)
            : 0;

        const ageGroupsData = [
            { label: '04-06 anos', min: 4, max: 6 },
            { label: '07-11 anos', min: 7, max: 11 },
            { label: '12-17 anos', min: 12, max: 17 },
            { label: '18-29 anos', min: 18, max: 29 },
            { label: '30-59 anos', min: 30, max: 59 },
            { label: '60+ anos', min: 60, max: 200 },
        ];

        const ageGroups = ageGroupsData.map(range => {
            const inRange = beneficiaries.filter(b => b.age >= range.min && b.age <= range.max);
            const masc = inRange.filter(b => b.gender === 'Masculino').length;
            const fem = inRange.filter(b => b.gender === 'Feminino').length;
            return { label: range.label, masc, fem, total: masc + fem };
        });

        // Add others/unknown if needed, or just append a catch-all? 
        // For now, simpler is better.

        return {
            totalBeneficiaries: displayTotalBeneficiaries,
            totalEducators,
            activeWorkshops: workshopsCount,
            activeCourses: activeCourseIds.length,
            notEnrolled: 0,
            occupancy: occupancyReal,
            frequency: 0,
            alerts: {
                overcrowded: 0,
                conflicts: 0,
                lowAdhesion: 0
            },
            ageGroups
        };
    }, [beneficiaries, courses]);

    const filteredCourses = useMemo(() => {
        return courses.filter(c => {
            const matchCategory = filterCategory === '' || c.category.toLowerCase() === filterCategory.toLowerCase();
            const currentShift = calculateShift(c.schedule);
            const matchShift = filterShift === '' || currentShift === filterShift;
            const matchStatus = filterStatus === '' || c.status === filterStatus;

            const matchExecutor = filterExecutor === '' || c.executor === filterExecutor;

            const matchName = searchCourse === '' || (c.name && c.name.toLowerCase().includes(searchCourse.toLowerCase()));

            let matchMonth = true;
            if (filterMonth) {
                if (!c.startDate || !c.endDate) matchMonth = false;
                else {
                    const [year, month] = filterMonth.split('-').map(Number);
                    const startOfMonth = new Date(year, month - 1, 1);
                    const endOfMonth = new Date(year, month, 0, 23, 59, 59);
                    const courseStart = new Date(c.startDate);
                    const courseEnd = new Date(c.endDate);
                    courseEnd.setHours(23, 59, 59);
                    matchMonth = courseStart <= endOfMonth && courseEnd >= startOfMonth;
                }
            }

            return matchCategory && matchShift && matchStatus && matchExecutor && matchMonth && matchName;
        });
    }, [courses, filterCategory, filterShift, filterStatus, filterExecutor, filterMonth, searchCourse]);

    const normalizeText = (text: string) => {
        if (!text) return "";
        return text
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase();
    };

    const filteredBeneficiaries = useMemo(() => {
        const term = normalizeText(searchBeneficiary || "");
        return beneficiaries.filter(b =>
            normalizeText(b.name || "").includes(term) ||
            (b.cpf && b.cpf.includes(searchBeneficiary))
        );
    }, [beneficiaries, searchBeneficiary]);

    const dayTranslate = (d: string) => {
        const dict: Record<string, string> = {
            'Segunda': 'Segunda', 'Segunda-feira': 'Segunda', 'Seg': 'Segunda',
            'Terça': 'Terça', 'Terça-feira': 'Terça', 'Ter': 'Terça',
            'Quarta': 'Quarta', 'Quarta-feira': 'Quarta', 'Qua': 'Quarta',
            'Quinta': 'Quinta', 'Quinta-feira': 'Quinta', 'Qui': 'Quinta',
            'Sexta': 'Sexta', 'Sexta-feira': 'Sexta', 'Sex': 'Sexta',
            'Sábado': 'Sábado', 'Sab': 'Sábado'
        };
        return dict[d] || d;
    };

    const maskCPF = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})/, '$1-$2')
            .replace(/(-\d{2})\d+?$/, '$1');
    };

    const handleCheckCPF = (value: string) => {
        const cleanCPF = value.replace(/\D/g, '');
        if (cleanCPF.length === 11) {
            setCpfCheckStatus('checking');
            const found = beneficiaries.find(b => b.cpf.replace(/\D/g, '') === cleanCPF);

            // Artificial delay for better UX (optional, but good for "checking" state feel)
            setTimeout(() => {
                if (found) {
                    setCpfCheckStatus('found');
                    // Don't set duplicateBeneficiary here because we are auto-editing, so we don't need the "Click to view" button which causes the name duplication.
                    setDuplicateBeneficiary(null);

                    // Auto-load data and switch to edit mode
                    setEditingBeneficiaryId(found.id);
                    setNewBeneficiary(prev => ({
                        ...found,
                        desiredCourseId: prev.desiredCourseId // Preserve selection
                    }));
                    setShowPreSelection(true); // Auto-expand criteria section
                    setBeneficiaryError(`Registro Localizado: ${found.name}. Atualize os dados conforme necessário.`);
                } else {
                    setCpfCheckStatus('notFound');
                    setDuplicateBeneficiary(null);
                    // If previously editing and now entered a new CPF (unlikely case but possible handling)
                    // We don't necessarily want to clear everything, but we should clear the ID to treat as new?
                    // For now, assume if 11 digits and not found -> New Beneficiary.
                    // IF we were editing (editingBeneficiaryId != null) and changed CPF to a new one, we are effectively morphing into a new person?
                    // Or just changing the CPF of the current person?
                    // Given the requirements, let's keep it simple. If not found, we clear the error.
                    // If we want to support changing a CPF of an existing user to a NEW unique CPF, 
                    // we should NOT clear editingBeneficiaryId unless we want to "Create New".
                    // BUT, usually CPF is immutable-ish. 
                    // Let's Just clear the error.
                    setBeneficiaryError(null);
                }
            }, 500);
        } else {
            setCpfCheckStatus('idle');
            setDuplicateBeneficiary(null);
            setBeneficiaryError(null);
        }
    };

    const maskPhone = (value: string) => {
        return value
            .replace(/\D/g, '')
            .replace(/^(\d{2})(\d)/g, '($1) $2')
            .replace(/(\d)(\d{4})$/, '$1-$2')
            .slice(0, 15);
    };

    const calculateAgeInfo = (birthDateStr: string) => {
        if (!birthDateStr) return { age: 0, ageGroup: 'N/A' };
        const birth = new Date(birthDateStr);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
            age--;
        }

        let ageGroup = "Criança";
        if (age >= 60) ageGroup = "Idoso";
        else if (age >= 30) ageGroup = "Adulto";
        else if (age >= 18) ageGroup = "Jovem Adulto";
        else if (age >= 12) ageGroup = "Adolescente";

        return { age, ageGroup };
    };

    const timeToMinutes = (timeStr: string) => {
        const [hours, minutes] = timeStr.trim().split(':').map(Number);
        return hours * 60 + minutes;
    };

    const checkTimeOverlap = (range1: string, range2: string) => {
        const parseRange = (r: string) => {
            const parts = r.toUpperCase().split(/\s*-\s*|\s*AS\s*/);
            if (parts.length < 2) return null;
            return {
                start: timeToMinutes(parts[0]),
                end: timeToMinutes(parts[1])
            };
        };
        const r1 = parseRange(range1);
        const r2 = parseRange(range2);
        if (!r1 || !r2) return false;
        return r1.start < r2.end && r2.start < r1.end;
    };

    const checkDateOverlap = (start1: string, end1: string, start2: string, end2: string) => {
        if (!start1 || !end1 || !start2 || !end2) return true;
        const s1 = new Date(start1).getTime();
        const e1 = new Date(end1).getTime();
        const s2 = new Date(start2).getTime();
        const e2 = new Date(end2).getTime();
        return s1 <= e2 && s2 <= e1;
    };

    const handleDeleteCourse = (course: Course) => {
        if (window.confirm(`Deseja realmente excluir permanentemente a turma "${course.name}"?`)) {
            setCourses(prev => prev.filter(c => c.id !== course.id));
        }
    };

    const handleUpdateEnrollmentStatus = (beneficiaryId: string, courseId: string, newStatus: 'Cursando' | 'Concluído' | 'Desistente') => {
        setBeneficiaries(prev => prev.map(b => {
            if (b.id === beneficiaryId) {
                return {
                    ...b,
                    enrollments: b.enrollments.map(e =>
                        e.courseId === courseId ? { ...e, status: newStatus } : e
                    )
                };
            }
            return b;
        }));
    };

    const handleRemoveStudentFromCourse = (beneficiaryId: string, courseId: string) => {
        if (window.confirm('Tem certeza que deseja remover este aluno desta turma? Esta ação não pode ser desfeita.')) {
            setBeneficiaries(prev => prev.map(b => {
                if (b.id === beneficiaryId) {
                    return {
                        ...b,
                        enrollments: b.enrollments.filter(e => e.courseId !== courseId)
                    };
                }
                return b;
            }));
        }
    };

    const handleSaveCourse = (e: React.FormEvent) => {
        e.preventDefault();
        setConflictError(null);

        const roomId = newCourse.roomId || '';
        const schedule = newCourse.schedule || '';
        const days = newCourse.daysOfWeek || [];

        const conflict = courses.find(c => {
            if (c.id === editingCourseId) return false;
            if (c.roomId !== roomId) return false;
            const hasSharedDays = c.daysOfWeek.some(d => days.includes(dayTranslate(d)));
            const hasOverlap = checkTimeOverlap(c.schedule, schedule);
            const hasDateOverlap = checkDateOverlap(c.startDate, c.endDate, newCourse.startDate || '', newCourse.endDate || '');
            return hasSharedDays && hasOverlap && hasDateOverlap;
        });

        if (conflict) {
            setConflictError(`CONFLITO: A sala já está ocupada por "${conflict.name}" neste horário e dias.`);
            return;
        }

        const courseData: Course = {
            id: editingCourseId || `course_${Math.random().toString(36).substr(2, 9)}`,
            name: newCourse.name || '',
            teacher: newCourse.teacher || '',
            roomId: newCourse.roomId || '',
            startDate: newCourse.startDate || '',
            endDate: newCourse.endDate || '',
            workload: newCourse.workload || '',
            schedule: newCourse.schedule || '',
            daysOfWeek: newCourse.daysOfWeek || [],
            executor: newCourse.executor || '',
            vacancies: Number(newCourse.vacancies) || 0,
            category: newCourse.category || 'Diversos',
            status: (newCourse.status as Course['status']) || 'Aguardando inscrições'
        };

        if (editingCourseId) {
            setCourses(prev => prev.map(c => c.id === editingCourseId ? courseData : c));
        } else {
            setCourses(prev => [...prev, courseData]);
        }
        closeCourseModal();
    };

    const handleSaveBeneficiary = (e: React.FormEvent) => {
        e.preventDefault();
        setBeneficiaryError(null);
        setDuplicateBeneficiary(null);

        // Validate Duplicate CPF
        const cleanCPF = (cpf: string) => cpf.replace(/\D/g, '');
        const currentCPF = cleanCPF(newBeneficiary.cpf || '');

        if (currentCPF) {
            const duplicate = beneficiaries.find(b => {
                if (b.id === editingBeneficiaryId) return false;
                return cleanCPF(b.cpf) === currentCPF;
            });

            if (duplicate) {
                setBeneficiaryError(`CPF já cadastrado para o aluno: `);
                setDuplicateBeneficiary(duplicate);
                return;
            }
        }

        const { age, ageGroup } = calculateAgeInfo(newBeneficiary.birthDate || '');
        const score = calculateBeneficiaryScore(newBeneficiary);

        const beneficiaryData: Beneficiary = {
            id: editingBeneficiaryId || `ben_${Math.random().toString(36).substr(2, 9)}`,
            name: newBeneficiary.name || '',
            cpf: newBeneficiary.cpf || '',
            birthDate: newBeneficiary.birthDate || '',
            age,
            ageGroup,
            gender: newBeneficiary.gender || 'Prefiro não informar',
            guardian: newBeneficiary.guardian || '',
            contact: newBeneficiary.contact || '',
            contact2: newBeneficiary.contact2 || '',
            address: newBeneficiary.address || '',
            addressNumber: newBeneficiary.addressNumber || '',
            neighborhood: newBeneficiary.neighborhood || '',
            city: newBeneficiary.city || '',
            state: newBeneficiary.state || '',
            zipCode: newBeneficiary.zipCode || '',
            status: (newBeneficiary.status as Beneficiary['status']) || 'Aluno',
            enrollments: (newBeneficiary as any).desiredCourseId
                ? [...(newBeneficiary.enrollments || []), {
                    courseId: (newBeneficiary as any).desiredCourseId,
                    startDate: courses.find(c => c.id === (newBeneficiary as any).desiredCourseId)?.startDate || new Date().toISOString(),
                    status: 'Aguardando Seleção'
                }]
                : newBeneficiary.enrollments || [],
            score: score,
            benefits: newBeneficiary.benefits,
            pcd: newBeneficiary.pcd,
            firstCourse: newBeneficiary.firstCourse,
            education: newBeneficiary.education,
            childrenCount: newBeneficiary.childrenCount,
            childrenActivity: newBeneficiary.childrenActivity,
            childrenActivityDetails: newBeneficiary.childrenActivityDetails,
            kitCourse: newBeneficiary.kitCourse,
            kitCourseDetails: newBeneficiary.kitCourseDetails
        };

        if (editingBeneficiaryId) {
            setBeneficiaries(prev => prev.map(b => b.id === editingBeneficiaryId ? beneficiaryData : b));
        } else {
            setBeneficiaries(prev => [beneficiaryData, ...prev]);
        }
        closeBeneficiaryModal();
    };

    const closeCourseModal = () => {
        setIsCourseModalOpen(false);
        setEditingCourseId(null);
        setConflictError(null);
        setNewCourse({ daysOfWeek: [], vacancies: 0, category: 'Diversos', executor: '', status: 'Aguardando inscrições', teacher: '' });
    };

    const closeBeneficiaryModal = () => {
        setIsBeneficiaryModalOpen(false);
        setEditingBeneficiaryId(null);
        setBeneficiaryError(null);
        setDuplicateBeneficiary(null);
        setCpfCheckStatus('idle');
        setNewBeneficiary({
            status: 'Titular',
            gender: 'Prefiro não informar',
            score: 0,
            benefits: { cearaSemFome: false, maisInfancia: false, bolsaFamilia: false },
            pcd: false,
            firstCourse: false,
            education: 'Analfabeto',
            childrenCount: 0,
            childrenActivity: false,
            kitCourse: false
        });
        setShowPreSelection(false);
    };

    const openEditCourse = (course: Course) => {
        setNewCourse({ ...course });
        setEditingCourseId(course.id);
        setConflictError(null);
        setIsCourseModalOpen(true);
    };

    const openEditBeneficiary = (beneficiary: Beneficiary) => {
        setNewBeneficiary({ ...beneficiary });
        setEditingBeneficiaryId(beneficiary.id);
        setBeneficiaryError(null);
        setDuplicateBeneficiary(null);
        setCpfCheckStatus('notFound'); // Assume valid/checked when editing existing
        setIsBeneficiaryModalOpen(true);
    };

    const handleUpdateRoomObservation = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRoom) return;
        setRooms(prev => prev.map(r => r.id === editingRoom.id ? editingRoom : r));
        setEditingRoom(null);
    };

    const handleDeleteObservation = (roomId: string) => {
        setRooms(prev => prev.map(r => r.id === roomId ? { ...r, observation: undefined } : r));
        setActiveRoomMenuId(null);
    };

    const toggleDay = (day: string) => {
        const current = newCourse.daysOfWeek || [];
        if (current.includes(day)) {
            setNewCourse({ ...newCourse, daysOfWeek: current.filter(d => d !== day) });
        } else {
            setNewCourse({ ...newCourse, daysOfWeek: [...current, day] });
        }
    };

    const handleRemoveEnrollment = (beneficiaryId: string, enrollmentIndex: number) => {
        if (window.confirm('Tem certeza que deseja remover este curso do histórico?')) {
            setBeneficiaries(prev => prev.map(b => {
                if (b.id === beneficiaryId) {
                    const newEnrollments = b.enrollments.filter((_, idx) => idx !== enrollmentIndex);
                    return { ...b, enrollments: newEnrollments };
                }
                return b;
            }));

            if (selectedBeneficiaryForHistory?.id === beneficiaryId) {
                setSelectedBeneficiaryForHistory(prev => {
                    if (!prev) return null;
                    const newEnrollments = prev.enrollments.filter((_, idx) => idx !== enrollmentIndex);
                    return { ...prev, enrollments: newEnrollments };
                });
            }
        }
    };



    const handleGenerateReport = async () => {
        setIsGeneratingReport(true);
        const result = await generateManagementReport({ beneficiaries, courses, rooms });
        setReport(result);
        setIsGeneratingReport(false);
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('pt-BR');
    };

    const inputClass = "w-full px-4 py-3.5 rounded-xl border border-emerald-100 bg-emerald-50/10 text-emerald-950 font-semibold placeholder-emerald-300 focus:bg-white focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/5 outline-none transition-all text-sm";
    const labelClass = "block text-[11px] font-black text-emerald-900/40 mb-2 uppercase tracking-[0.15em]";
    const pageTitleClass = "text-4xl font-black text-emerald-950 tracking-tight leading-none";
    const pageSubTitleClass = "text-emerald-800/70 font-semibold mt-2 text-base";

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (activeRoomMenuId && !(event.target as HTMLElement).closest('.room-actions-menu')) {
                setActiveRoomMenuId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [activeRoomMenuId]);

    const renderShiftBadge = (schedule: string) => {
        const shift = calculateShift(schedule);
        const baseStyle = "flex items-center gap-2 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all shadow-sm";
        switch (shift) {
            case 'Manhã':
                return <div className={`${baseStyle} bg-amber-50 text-amber-600 border border-amber-100`}><Sun className="w-3 h-3" /> Manhã</div>;
            case 'Tarde':
                return <div className={`${baseStyle} bg-orange-50 text-orange-600 border border-orange-100`}><Sunset className="w-3 h-3" /> Tarde</div>;
            case 'Noite':
                return <div className={`${baseStyle} bg-indigo-50 text-indigo-600 border border-indigo-100`}><Moon className="w-3 h-3" /> Noite</div>;
            default: return null;
        }
    };

    const renderContent = () => {
        switch (currentView) {
            case 'inicio':
                // Cálculos para o Dashboard
                const certifiedCoursesCount = courses.filter(c => c.status === 'Certificado').length;
                const certifiedStudentsCount = beneficiaries.reduce((acc, curr) =>
                    acc + (curr.enrollments.filter(e => {
                        const course = courses.find(c => c.id === e.courseId);
                        return e.status === 'Concluído' && course?.status === 'Certificado';
                    }).length || 0)
                    , 0);

                const statsData = {
                    inProgress: courses.filter(c => c.status === 'Em andamento').length,
                    openRegistrations: courses.filter(c => c.status === 'Inscrições abertas').length,
                    scheduled: courses.length,
                    completed: courses.filter(c => c.status === 'Concluido').length,
                    certifications: `${certifiedStudentsCount} Alunos | ${certifiedCoursesCount} Turmas`
                };

                const handleDashboardCardClick = (type: string, title: string) => {
                    let items: any[] = [];
                    let dataType: 'course' | 'beneficiary' = 'course';

                    switch (type) {
                        case 'inProgress':
                            items = courses
                                .filter(c => c.status === 'Em andamento')
                                .map(c => ({
                                    id: c.id,
                                    mainText: c.name,
                                    subText: `${c.schedule} - ${c.daysOfWeek.join(', ')}`,
                                    status: c.status
                                }));
                            break;
                        case 'openRegistrations':
                            items = courses
                                .filter(c => c.status === 'Inscrições abertas')
                                .map(c => ({
                                    id: c.id,
                                    mainText: c.name,
                                    subText: `${c.vacancies} vagas - Início: ${formatDate(c.startDate)}`,
                                    status: c.status
                                }));
                            break;
                        case 'scheduled':
                            items = courses
                                .map(c => ({
                                    id: c.id,
                                    mainText: c.name,
                                    subText: `Status: ${c.status}`,
                                    status: c.status
                                }));
                            break;
                        case 'completed':
                            items = courses
                                .filter(c => c.status === 'Concluido')
                                .map(c => ({
                                    id: c.id,
                                    mainText: c.name,
                                    subText: `Finalizado em: ${formatDate(c.endDate)}`,
                                    status: c.status
                                }));
                            break;
                        case 'certifications':
                            dataType = 'course'; // We list courses first
                            items = courses
                                .filter(c => c.status === 'Certificado')
                                .map(c => {
                                    const count = beneficiaries.filter(b =>
                                        b.enrollments.some(e => e.courseId === c.id && e.status === 'Concluído')
                                    ).length;
                                    return {
                                        id: c.id,
                                        mainText: c.name,
                                        subText: `${count} alunos certificados`,
                                        status: 'Certificado',
                                        clickAction: 'OPEN_STUDENT_LIST',
                                        courseId: c.id
                                    };
                                });
                            break;
                    }

                    setDashboardModalData({ title, items, type: dataType });
                    setIsDashboardModalOpen(true);
                };

                const dashboardCards = [
                    { type: 'inProgress', label: 'Cursos em Andamento', value: statsData.inProgress, icon: <Activity className="w-8 h-8 text-blue-500" />, bg: 'bg-blue-50', border: 'border-blue-100', text: 'text-blue-900', sub: 'Turmas ativas' },
                    { type: 'openRegistrations', label: 'Inscrições Abertas', value: statsData.openRegistrations, icon: <UserPlus className="w-8 h-8 text-emerald-500" />, bg: 'bg-emerald-50', border: 'border-emerald-100', text: 'text-emerald-900', sub: 'Novas turmas' },
                    { type: 'scheduled', label: 'Em Cronograma', value: statsData.scheduled, icon: <Calendar className="w-8 h-8 text-amber-500" />, bg: 'bg-amber-50', border: 'border-amber-100', text: 'text-amber-900', sub: 'Aguardando início' },
                    { type: 'completed', label: 'Cursos Finalizados', value: statsData.completed, icon: <CheckCircle className="w-8 h-8 text-slate-500" />, bg: 'bg-slate-50', border: 'border-slate-100', text: 'text-slate-900', sub: 'Histórico' },
                    { type: 'certifications', label: 'Certificações', value: statsData.certifications, icon: <Award className="w-8 h-8 text-violet-500" />, bg: 'bg-violet-50', border: 'border-violet-100', text: 'text-violet-900', sub: 'Total emitido' },
                ];

                return (
                    <div className="space-y-10 animate-in slide-in-from-bottom-4 duration-300">
                        <header className="border-b border-emerald-100 pb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-6">
                            <div>
                                <h2 className={pageTitleClass}>Visão Geral</h2>
                                <p className={pageSubTitleClass}>Resumo das atividades do complexo.</p>
                            </div>
                            <button
                                onClick={() => setCurrentView('reports')}
                                className="flex items-center gap-3 px-6 py-3 bg-emerald-50 text-emerald-800 rounded-xl text-[10px] font-black hover:bg-emerald-100 transition-all border border-emerald-100 uppercase tracking-widest"
                            >
                                <FileBarChart className="w-4 h-4" /> Relatório Administrativo
                            </button>
                        </header>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                            {dashboardCards.map((card, index) => (
                                <div
                                    key={index}
                                    onClick={() => handleDashboardCardClick(card.type, card.label)}
                                    className={`p-6 rounded-[2rem] border ${card.border} ${card.bg} transition-all hover:shadow-lg cursor-pointer hover:scale-[1.02] active:scale-[0.98] flex flex-col items-start justify-between min-h-[160px]`}
                                >
                                    <div className="p-3 bg-white rounded-2xl shadow-sm mb-4">
                                        {card.icon}
                                    </div>
                                    <div>
                                        <p className={`text-3xl font-black ${card.text} tracking-tighter mb-1`}>{card.value}</p>
                                        <p className="text-[11px] font-black uppercase tracking-widest opacity-60">{card.label}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Seção Visual Adicional: Status de Salas */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="p-8 bg-white rounded-[2.5rem] border border-emerald-100 shadow-sm">
                                <h3 className="text-xl font-black text-emerald-950 mb-6 flex items-center gap-3">
                                    <Building2 className="w-6 h-6 text-emerald-600" />
                                    Ocupação de Salas
                                </h3>
                                <div className="space-y-4">
                                    {rooms.map(room => {
                                        const activeInRoom = courses.filter(c => c.roomId === room.id && c.status === 'Em andamento').length;
                                        return (
                                            <div key={room.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-2 h-2 rounded-full ${activeInRoom > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                                                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">{room.name}</span>
                                                </div>
                                                <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase ${activeInRoom > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                                                    {activeInRoom > 0 ? `${activeInRoom} Atividade(s)` : 'Livre'}
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>

                            <div className="p-8 bg-emerald-900 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-32 bg-emerald-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />
                                <div className="relative z-10 h-full flex flex-col justify-between">
                                    <div>
                                        <h3 className="text-2xl font-black mb-2">Próximos Passos</h3>
                                        <p className="text-emerald-400/80 font-medium text-sm leading-relaxed max-w-sm">
                                            Acompanhe o cronograma para garantir que todas as turmas agendadas tenham insumos e instrutores preparados.
                                        </p>
                                    </div>
                                    <button onClick={() => setCurrentView('schedule')} className="mt-8 self-start px-8 py-4 bg-white text-emerald-950 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-emerald-50 transition-all flex items-center gap-3">
                                        Ver Cronograma <Layout className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            case 'beneficiaries':
                const sortedBeneficiaries = showRanking
                    ? [...filteredBeneficiaries]
                        .filter(b => {
                            if (!rankingCourseFilter) return true;
                            return b.enrollments.some(e => e.courseId === rankingCourseFilter);
                        })
                        .sort(compareBeneficiaries)
                    : filteredBeneficiaries;

                return (
                    <div className="space-y-10 animate-in slide-in-from-bottom-4 duration-300">
                        <header className="flex flex-col md:flex-row md:justify-between md:items-end border-b border-emerald-100 pb-8 gap-6">
                            <div><h2 className={pageTitleClass}>Beneficiários</h2><p className={pageSubTitleClass}>Gestão de matrículas e frequência.</p></div>
                            <div className="flex items-center gap-4 w-full md:w-auto">
                                <div className="relative flex-1 md:w-64">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
                                    <input
                                        type="text"
                                        placeholder="Buscar por nome ou CPF..."
                                        value={searchBeneficiary}
                                        onChange={(e) => setSearchBeneficiary(e.target.value)}
                                        className={`${inputClass} pl-12 py-3 rounded-2xl`}
                                    />
                                </div>
                                <button
                                    onClick={() => setShowRanking(!showRanking)}
                                    className={`flex items-center gap-2 px-6 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${showRanking ? 'bg-emerald-100 text-emerald-800' : 'bg-white border border-emerald-100 text-emerald-600 hover:bg-emerald-50'}`}
                                >
                                    {showRanking ? <LayoutList className="w-4 h-4" /> : <Trophy className="w-4 h-4" />}
                                    {showRanking ? 'Ver Lista Normal' : 'Ver Ranking'}
                                </button>

                                {/* Course Filter for Ranking */}
                                {showRanking && (
                                    <div className="relative w-full md:w-64">
                                        <select
                                            value={rankingCourseFilter}
                                            onChange={(e) => setRankingCourseFilter(e.target.value)}
                                            className={`${inputClass} appearance-none cursor-pointer`}
                                        >
                                            <option value="">Todas as Turmas (Geral)</option>
                                            {courses.map(c => (
                                                <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400 pointer-events-none" />
                                    </div>
                                )}
                                <button
                                    onClick={() => {
                                        setEditingBeneficiaryId(null);
                                        setNewBeneficiary({ status: 'Aluno', gender: 'Prefiro não informar', score: 0 });
                                        setBeneficiaryError(null);
                                        setDuplicateBeneficiary(null);
                                        setIsBeneficiaryModalOpen(true);
                                    }}
                                    className="flex items-center gap-3 px-8 py-4 bg-emerald-900 text-white rounded-2xl text-xs font-black hover:bg-emerald-950 transition-all shadow-xl uppercase tracking-widest"
                                >
                                    <Plus className="w-4 h-4" /> Novo Aluno
                                </button>
                            </div>
                        </header>
                        <DataTable<Beneficiary>
                            data={sortedBeneficiaries}
                            columns={[
                                ...(showRanking ? [
                                    { header: 'Rank', accessor: (b: Beneficiary) => <span className="font-black text-emerald-950">#{sortedBeneficiaries.indexOf(b) + 1}</span>, className: 'w-16 text-center' } as any,
                                    { header: 'Pontuação', accessor: (b: Beneficiary) => <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black">{b.score || 0} pts</span> } as any
                                ] : []),
                                {
                                    header: 'Nome Completo', accessor: (b) => (
                                        <div className="flex items-center gap-4">
                                            <button
                                                onClick={() => { setSelectedBeneficiaryForHistory(b); setIsHistoryModalOpen(true); }}
                                                className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-all"
                                                title="Ver histórico de cursos"
                                            >
                                                <History className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => { setSelectedBeneficiaryForEnrollment(b); setNewEnrollment({ status: 'Cursando' }); setIsEnrollmentModalOpen(true); }}
                                                className="p-2 bg-emerald-900 text-white rounded-lg hover:bg-emerald-950 transition-all"
                                                title="Matricular em nova turma"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </button>
                                            <div className="flex flex-col">
                                                <span className="text-emerald-950 font-black">{b.name}</span>
                                                <span className="text-[10px] text-emerald-600/60 font-mono">{b.cpf}</span>
                                            </div>
                                        </div>
                                    )
                                },
                                {
                                    header: 'Idade / Grupo', accessor: (b) => (
                                        <div className="flex flex-col">
                                            <span className="font-bold">{b.age} anos</span>
                                            <span className="text-[10px] text-emerald-500 font-black uppercase">{b.ageGroup}</span>
                                        </div>
                                    )
                                },
                                {
                                    header: 'Cursos Ativos', accessor: (b) => {
                                        const activeEnrollments = b.enrollments.filter(e => e.status === 'Cursando');
                                        return (
                                            <div className="flex flex-col gap-1">
                                                {activeEnrollments.length === 0 ? <span className="text-slate-400 text-[10px] font-bold uppercase">Sem matrícula ativa</span> :
                                                    activeEnrollments.map((en, idx) => {
                                                        const c = courses.find(course => course.id === en.courseId);
                                                        return (
                                                            <span key={idx} className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100">
                                                                {c?.name || 'Curso Removido'}
                                                            </span>
                                                        )
                                                    })
                                                }
                                            </div>
                                        );
                                    }
                                },
                                {
                                    header: 'Situação', accessor: (b) => (
                                        <select
                                            value={b.status}
                                            onChange={(e) => handleQuickUpdateBeneficiary(b.id, 'status', e.target.value as Beneficiary['status'])}
                                            className={`px-3 py-1.5 rounded-full border text-[9px] font-black uppercase tracking-wider shadow-sm outline-none transition-all cursor-pointer appearance-none text-center min-w-[120px] ${b.status === 'Titular' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' :
                                                b.status === 'Reserva' ? 'bg-amber-100 text-amber-800 border-amber-200' :
                                                    'bg-red-50 text-red-700 border-red-100'
                                                }`}
                                        >
                                            <option value="Titular">Titular</option>
                                            <option value="Reserva">Reserva</option>
                                            <option value="Desistente">Desistente</option>
                                            {/* Backward compatibility if needed, but for now we expose these 3 */}
                                            {b.status === 'Aluno' && <option value="Aluno">Aluno (Antigo)</option>}
                                        </select>
                                    )
                                }
                            ]}
                            onEdit={openEditBeneficiary}
                            onDelete={(b) => { if (window.confirm('Excluir aluno permanentemente?')) setBeneficiaries(prev => prev.filter(x => x.id !== b.id)); }}
                        />

                        {/* Modal de Histórico Completo */}
                        {isHistoryModalOpen && selectedBeneficiaryForHistory && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-6">
                                <div className="bg-white rounded-[3rem] w-full max-w-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
                                    <div className="p-10 bg-emerald-900 text-white flex justify-between items-center flex-shrink-0">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3 bg-emerald-800 rounded-2xl"><ScrollText className="w-6 h-6 text-emerald-400" /></div>
                                            <div>
                                                <h3 className="text-2xl font-black tracking-tight">Histórico Acadêmico</h3>
                                                <p className="text-emerald-400 font-bold text-xs uppercase tracking-widest">{selectedBeneficiaryForHistory.name}</p>
                                            </div>
                                        </div>
                                        <button onClick={() => { setIsHistoryModalOpen(false); setSelectedBeneficiaryForHistory(null); }} className="p-3 rounded-2xl bg-emerald-800/50 hover:bg-emerald-800 text-emerald-100 transition-all"><X className="w-6 h-6" /></button>
                                    </div>
                                    <div className="p-8 overflow-y-auto flex-1 bg-slate-50">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-200">
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Curso</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Início</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Situação</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Ações</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {selectedBeneficiaryForHistory.enrollments.map((en, idx) => {
                                                    const c = courses.find(x => x.id === en.courseId);
                                                    return (
                                                        <tr key={idx} className="group hover:bg-white transition-colors">
                                                            <td className="py-4 pr-4">
                                                                <p className="font-bold text-slate-700">{c?.name || 'Curso Removido'}</p>
                                                                <p className="text-[10px] text-slate-400 uppercase">{c?.category}</p>
                                                            </td>
                                                            <td className="py-4 pr-4 text-xs font-semibold text-slate-600">{formatDate(en.startDate)}</td>
                                                            <td className="py-4">
                                                                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wide ${en.status === 'Cursando' ? 'bg-blue-50 text-blue-600' :
                                                                    en.status === 'Concluído' ? 'bg-emerald-50 text-emerald-600' :
                                                                        en.status === 'Desistente' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                                                                    }`}>
                                                                    {en.status}
                                                                </span>
                                                            </td>
                                                            <td className="py-4 text-right pr-2">
                                                                <button
                                                                    onClick={() => handleRemoveEnrollment(selectedBeneficiaryForHistory.id, idx)}
                                                                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                                    title="Remover matrícula"
                                                                >
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    )
                                                })}
                                            </tbody>
                                        </table>
                                        {selectedBeneficiaryForHistory.enrollments.length === 0 && (
                                            <div className="text-center py-10">
                                                <p className="text-slate-400 font-bold text-sm">Nenhum registro encontrado.</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Modal de Nova Matrícula (+ button) */}
                        {isEnrollmentModalOpen && selectedBeneficiaryForEnrollment && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[80] flex items-center justify-center p-6">
                                <div className="bg-white rounded-[3rem] w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                                    <div className="p-8 bg-emerald-900 text-white flex justify-between items-center">
                                        <h3 className="text-xl font-black">Nova Matrícula</h3>
                                        <button onClick={() => { setIsEnrollmentModalOpen(false); setSelectedBeneficiaryForEnrollment(null); }}><X className="w-6 h-6" /></button>
                                    </div>
                                    <div className="p-8 space-y-6">
                                        <div>
                                            <label className={labelClass}>Selecionar Turma</label>
                                            <select
                                                value={newEnrollment.courseId || ''}
                                                onChange={e => {
                                                    const selectedCourse = courses.find(c => c.id === e.target.value);
                                                    setNewEnrollment({
                                                        ...newEnrollment,
                                                        courseId: e.target.value,
                                                        startDate: selectedCourse ? (selectedCourse.startDate || '') : newEnrollment.startDate
                                                    });
                                                }}
                                                className={inputClass}
                                            >
                                                <option value="">Selecione...</option>
                                                {courses.filter(c => c.status !== 'Concluido' && c.status !== 'Suspenso').map(c => (
                                                    <option key={c.id} value={c.id}>{c.name} ({c.schedule})</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className={labelClass}>Data de Início</label>
                                            <input
                                                type={newEnrollment.startDate ? "date" : "text"}
                                                placeholder="A definir"
                                                onFocus={(e) => e.target.type = "date"}
                                                onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }}
                                                value={newEnrollment.startDate || ''}
                                                onChange={e => setNewEnrollment({ ...newEnrollment, startDate: e.target.value })}
                                                className={inputClass}
                                            />
                                        </div>
                                        <div>
                                            <label className={labelClass}>Status Inicial</label>
                                            <select value={newEnrollment.status} onChange={e => setNewEnrollment({ ...newEnrollment, status: e.target.value as any })} className={inputClass}>
                                                <option value="Cursando">Cursando</option>
                                                <option value="Reserva">Reserva</option>
                                            </select>
                                        </div>
                                        <button
                                            onClick={() => {
                                                if (!newEnrollment.courseId || !newEnrollment.startDate) return;
                                                const updatedEnrollments = [...selectedBeneficiaryForEnrollment.enrollments, newEnrollment as Enrollment];
                                                setBeneficiaries(prev => prev.map(b => b.id === selectedBeneficiaryForEnrollment.id ? { ...b, enrollments: updatedEnrollments } : b));
                                                setIsEnrollmentModalOpen(false);
                                                setNewEnrollment({ status: 'Cursando' });
                                                setSelectedBeneficiaryForEnrollment(null);
                                            }}
                                            className="w-full py-4 bg-emerald-600 text-white rounded-xl font-black uppercase tracking-widest hover:bg-emerald-700 transition-all"
                                        >
                                            Confirmar Matrícula
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {isBeneficiaryModalOpen && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[70] flex items-center justify-center p-6">
                                <div className="bg-white rounded-[3rem] w-full max-w-4xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col animate-in zoom-in-95 duration-200 print:hidden">
                                    <div className="p-10 bg-emerald-900 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                        <div><h3 className="text-3xl font-black tracking-tighter">{editingBeneficiaryId ? 'Editar Aluno' : 'Novo Aluno'}</h3><p className="text-emerald-400 font-bold text-xs uppercase tracking-widest mt-2">Complexo Social João XXIII</p></div>
                                        <div className="flex items-center gap-4 w-full md:w-auto">
                                            <button onClick={closeBeneficiaryModal} className="px-6 py-4 rounded-2xl bg-emerald-800/50 hover:bg-emerald-800 text-emerald-200 text-[10px] font-black uppercase tracking-widest transition-all">Cancelar</button>
                                            <button form="beneficiary-form" type="submit" className="flex-1 md:flex-none flex items-center justify-center gap-3 px-10 py-4 bg-emerald-400 text-emerald-950 rounded-2xl text-[10px] font-black uppercase hover:bg-white transition-all"><Save className="w-4 h-4" />Confirmar e Salvar</button>
                                        </div>
                                    </div>
                                    <form id="beneficiary-form" onSubmit={handleSaveBeneficiary} className="p-10 overflow-y-auto space-y-10 bg-white">
                                        {beneficiaryError && (
                                            <div className="bg-red-50 border-2 border-red-200 p-6 rounded-[2rem] flex items-start gap-4 animate-in slide-in-from-top-4 duration-300">
                                                <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
                                                <div>
                                                    <p className="text-red-700 font-black text-xs uppercase tracking-widest mb-1">Atenção</p>
                                                    <p className="text-red-600/80 text-sm font-bold leading-relaxed">
                                                        {beneficiaryError}
                                                        {duplicateBeneficiary && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setIsBeneficiaryModalOpen(false);
                                                                    setSelectedBeneficiaryForEnrollment(duplicateBeneficiary);
                                                                    setNewEnrollment({ status: 'Cursando' });
                                                                    setIsEnrollmentModalOpen(true);
                                                                }}
                                                                className="underline font-black hover:text-red-800 transition-colors cursor-pointer ml-1"
                                                            >
                                                                {duplicateBeneficiary.name}
                                                            </button>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                        <section className="space-y-6">
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <User className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Dados Pessoais</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                                                <div className="md:col-span-2">
                                                    <label className={labelClass}>CPF <span className="text-emerald-600/50 text-[10px] lowercase font-normal">(Digitação obrigatória para liberar o cadastro)</span></label>
                                                    <div className="relative">
                                                        <CreditCard className={`absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 ${cpfCheckStatus === 'found' ? 'text-red-500' : cpfCheckStatus === 'notFound' ? 'text-emerald-500' : 'text-emerald-400'}`} />
                                                        <input
                                                            type="text"
                                                            required
                                                            disabled={!!editingBeneficiaryId} // Disable CPF edit if in edit mode (optional, but usually good practice to not change PK/Unique)
                                                            value={newBeneficiary.cpf || ''}
                                                            onChange={e => {
                                                                const val = maskCPF(e.target.value);
                                                                setNewBeneficiary({ ...newBeneficiary, cpf: val });
                                                                if (!editingBeneficiaryId) handleCheckCPF(val);
                                                            }}
                                                            className={`${inputClass} pl-11 ${cpfCheckStatus === 'found' ? 'border-red-300 ring-red-100' : cpfCheckStatus === 'notFound' ? 'border-emerald-500 ring-emerald-100 bg-emerald-50/30' : ''}`}
                                                            placeholder="000.000.000-00"
                                                        />
                                                        {cpfCheckStatus === 'checking' && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-emerald-600" />}
                                                        {cpfCheckStatus === 'found' && <ShieldAlert className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-red-500" />}
                                                        {cpfCheckStatus === 'notFound' && <CheckCircle className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />}
                                                    </div>
                                                </div>

                                                <div className={`md:col-span-2 transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                                    <label className={labelClass}>Nome Completo</label>
                                                    <input type="text" required value={newBeneficiary.name || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, name: e.target.value })} className={inputClass} placeholder="Nome do aluno" />
                                                </div>

                                                <div className={`transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                                    <label className={labelClass}>Gênero</label>
                                                    <select required value={newBeneficiary.gender || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, gender: e.target.value })} className={inputClass}>
                                                        <option value="Feminino">Feminino</option>
                                                        <option value="Masculino">Masculino</option>
                                                        <option value="Não-binário">Não-binário</option>
                                                        <option value="Prefiro não informar">Prefiro não informar</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </section>

                                        {/* Pre-Selection Section (Available when CPF checks out) */}
                                        {(cpfCheckStatus === 'notFound' || editingBeneficiaryId) && (
                                            <div className="space-y-6">
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPreSelection(!showPreSelection)}
                                                    className={`w-full py-3 px-4 rounded-xl border border-dashed flex items-center justify-center gap-2 transition-all group ${showPreSelection ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-emerald-300 hover:text-emerald-600'}`}
                                                >
                                                    {showPreSelection ? <ChevronUp className="w-4 h-4" /> : <Star className="w-4 h-4" />}
                                                    <span className="text-xs font-black uppercase tracking-wider">{showPreSelection ? 'Ocultar Pré-Seleção' : 'Realizar Pré-Seleção / Pontuação'}</span>
                                                </button>

                                                {showPreSelection && (
                                                    <section className="space-y-6 animate-in slide-in-from-top-4 duration-300 bg-emerald-50/50 p-6 rounded-[2rem] border border-emerald-100/50">
                                                        <div className="flex items-center gap-3 border-b border-emerald-200/50 pb-3">
                                                            <Star className="w-5 h-5 text-emerald-600" />
                                                            <h4 className="text-lg font-black text-emerald-950 tracking-tight">Critérios de Pontuação</h4>
                                                        </div>

                                                        {/* Target Course Selection */}
                                                        <div className="bg-white p-6 rounded-2xl border border-emerald-100 shadow-sm">
                                                            <label className={labelClass}>Curso Pretendido (Seleção)</label>
                                                            <p className="text-[10px] text-slate-400 mb-2">Selecione o curso para o qual este aluno está se candidatando.</p>
                                                            <select
                                                                value={(newBeneficiary as any).desiredCourseId || ''}
                                                                onChange={e => setNewBeneficiary({ ...newBeneficiary, desiredCourseId: e.target.value } as any)}
                                                                className={inputClass}
                                                            >
                                                                <option value="">Selecione um curso...</option>
                                                                {courses.filter(c => c.status === 'Inscrições abertas' || c.status === 'Aguardando inscrições').map(c => (
                                                                    <option key={c.id} value={c.id}>{c.name} ({c.shift}) - {c.vacancies} Vagas</option>
                                                                ))}
                                                            </select>
                                                        </div>

                                                        {/* Classification Fields */}
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                            <div className="space-y-4">
                                                                <label className={labelClass}>Benefícios Sociais</label>
                                                                <div className="space-y-3 bg-white p-4 rounded-2xl border border-emerald-100">
                                                                    <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={newBeneficiary.benefits?.cearaSemFome} onChange={e => setNewBeneficiary({ ...newBeneficiary, benefits: { ...newBeneficiary.benefits!, cearaSemFome: e.target.checked } })} className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300" /> <span className="text-xs font-bold text-slate-700">Ceará Sem Fome (+200)</span></label>
                                                                    <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={newBeneficiary.benefits?.maisInfancia} onChange={e => setNewBeneficiary({ ...newBeneficiary, benefits: { ...newBeneficiary.benefits!, maisInfancia: e.target.checked } })} className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300" /> <span className="text-xs font-bold text-slate-700">Mais Infância (+200)</span></label>
                                                                    <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={newBeneficiary.benefits?.bolsaFamilia} onChange={e => setNewBeneficiary({ ...newBeneficiary, benefits: { ...newBeneficiary.benefits!, bolsaFamilia: e.target.checked } })} className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300" /> <span className="text-xs font-bold text-slate-700">Bolsa Família (0)</span></label>
                                                                </div>
                                                            </div>

                                                            <div className="space-y-6">
                                                                <div>
                                                                    <label className={labelClass}>Condição PCD (+40)</label>
                                                                    <div className="flex gap-4">
                                                                        <label className="flex items-center gap-2 cursor-pointer bg-white px-4 py-2 rounded-xl border border-emerald-100"><input type="radio" name="pcd" checked={newBeneficiary.pcd === true} onChange={() => setNewBeneficiary({ ...newBeneficiary, pcd: true })} className="text-emerald-600" /> <span className="text-xs font-bold text-slate-700">Sim</span></label>
                                                                        <label className="flex items-center gap-2 cursor-pointer bg-white px-4 py-2 rounded-xl border border-emerald-100"><input type="radio" name="pcd" checked={newBeneficiary.pcd === false} onChange={() => setNewBeneficiary({ ...newBeneficiary, pcd: false })} className="text-emerald-600" /> <span className="text-xs font-bold text-slate-700">Não</span></label>
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <label className={labelClass}>Primeiro Curso no Complexo? (+30)</label>
                                                                    <div className="flex gap-4">
                                                                        <label className="flex items-center gap-2 cursor-pointer bg-white px-4 py-2 rounded-xl border border-emerald-100"><input type="radio" name="firstCourse" checked={newBeneficiary.firstCourse === true} onChange={() => setNewBeneficiary({ ...newBeneficiary, firstCourse: true })} className="text-emerald-600" /> <span className="text-xs font-bold text-slate-700">Sim</span></label>
                                                                        <label className="flex items-center gap-2 cursor-pointer bg-white px-4 py-2 rounded-xl border border-emerald-100"><input type="radio" name="firstCourse" checked={newBeneficiary.firstCourse === false} onChange={() => setNewBeneficiary({ ...newBeneficiary, firstCourse: false })} className="text-emerald-600" /> <span className="text-xs font-bold text-slate-700">Não</span></label>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
                                                                <div>
                                                                    <label className={labelClass}>Escolaridade</label>
                                                                    <select value={newBeneficiary.education} onChange={e => setNewBeneficiary({ ...newBeneficiary, education: e.target.value as any })} className={inputClass}>
                                                                        <option value="Analfabeto">Analfabeto (+15)</option>
                                                                        <option value="Fundamental I (1-5)">Fundamental I (1º ao 5º) (+10)</option>
                                                                        <option value="Fundamental II (6-9)">Fundamental II (6º ao 9º) (+5)</option>
                                                                        <option value="Fundamental Completo">Fundamental Completo (+4)</option>
                                                                        <option value="Médio Incompleto">Médio Incompleto (+2)</option>
                                                                        <option value="Médio Completo">Médio Completo (+1)</option>
                                                                        <option value="Superior">Superior (0)</option>
                                                                    </select>
                                                                </div>
                                                                <div>
                                                                    <label className={labelClass}>Qtd. Filhos (até 14 anos) (5pts/filho)</label>
                                                                    <input type="number" min="0" value={newBeneficiary.childrenCount || 0} onChange={e => setNewBeneficiary({ ...newBeneficiary, childrenCount: parseInt(e.target.value) || 0 })} className={inputClass} />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </section>
                                                )}
                                            </div>
                                        )}
                                        <section className={`space-y-6 transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <BookOpen className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Matrículas e Cursos</h4>
                                            </div>
                                            <div className="p-6 bg-slate-50 border border-slate-100 rounded-2xl">
                                                <p className="text-sm font-bold text-slate-600 mb-4">Gerencie as matrículas deste aluno clicando no botão "+" na tabela principal.</p>
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                    <div>
                                                        <label className={labelClass}>Situação do Beneficiário</label>
                                                        <select required value={newBeneficiary.status || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, status: e.target.value as Beneficiary['status'] })} className={inputClass}>
                                                            <option value="Titular">Titular</option>
                                                            <option value="Reserva">Reserva</option>
                                                            {/* Keeping old options for viewing old records? Or just enforcing new ones for new/edit? 
                                  User said "no campo... vai colocar Titular ou Reserva". I will show these.
                                  I will add existing ones if they are not these, just in case user edits an old 'Aluno'.
                                  Actually for 'New Benefit' we definitely want these. For 'Edit' we might want others.
                                  Simple approach: Show these two.
                              */}
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        </section>
                                        <section className={`space-y-6 transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <Baby className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Nascimento e Idade</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <div><label className={labelClass}>Data de Nascimento</label><input type="date" required value={newBeneficiary.birthDate || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, birthDate: e.target.value })} className={inputClass} /></div>
                                                <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
                                                    <label className={labelClass}>Idade Calculada</label>
                                                    <p className="text-2xl font-black text-emerald-950">{calculateAgeInfo(newBeneficiary.birthDate || '').age} <span className="text-xs text-emerald-600/50 font-bold uppercase">Anos</span></p>
                                                </div>
                                                <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
                                                    <label className={labelClass}>Faixa Etária</label>
                                                    <p className="text-sm font-black text-emerald-900 uppercase tracking-widest">{calculateAgeInfo(newBeneficiary.birthDate || '').ageGroup}</p>
                                                </div>
                                            </div>
                                        </section>
                                        <section className={`space-y-6 transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <MapPin className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Endereço</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                                <div>
                                                    <label className={labelClass}>CEP <span className="text-red-500">*</span></label>
                                                    <input
                                                        id="cep"
                                                        type="text"
                                                        required
                                                        value={newBeneficiary.zipCode || ''}
                                                        onChange={e => {
                                                            let v = e.target.value.replace(/\D/g, '');
                                                            if (v.length > 8) v = v.substring(0, 8);
                                                            if (v.length > 5) v = v.replace(/^(\d{5})(\d)/, '$1-$2');
                                                            setNewBeneficiary({ ...newBeneficiary, zipCode: v });
                                                        }}
                                                        className={inputClass}
                                                        placeholder="00000-000"
                                                    />
                                                </div>
                                                <div className="md:col-span-3">
                                                    <label className={labelClass}>Logradouro / Rua</label>
                                                    <input id="rua" type="text" value={newBeneficiary.address || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, address: e.target.value })} className={inputClass} placeholder="Nome da rua" />
                                                </div>
                                                <div>
                                                    <label className={labelClass}>Número</label>
                                                    <input id="numero" type="text" value={newBeneficiary.addressNumber || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, addressNumber: e.target.value })} className={inputClass} placeholder="Nº" />
                                                </div>
                                                <div className="md:col-span-1">
                                                    <label className={labelClass}>Bairro</label>
                                                    <input id="bairro" type="text" value={newBeneficiary.neighborhood || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, neighborhood: e.target.value })} className={inputClass} placeholder="Bairro" />
                                                </div>
                                                <div className="md:col-span-1">
                                                    <label className={labelClass}>Cidade</label>
                                                    <input id="cidade" type="text" value={newBeneficiary.city || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, city: e.target.value })} className={inputClass} placeholder="Cidade" />
                                                </div>
                                                <div className="md:col-span-1">
                                                    <label className={labelClass}>Estado</label>
                                                    <input id="estado" type="text" value={newBeneficiary.state || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, state: e.target.value })} className={inputClass} placeholder="UF" maxLength={2} />
                                                </div>
                                            </div>
                                        </section>
                                        <section className={`space-y-6 transition-all duration-300 ${cpfCheckStatus !== 'notFound' && !editingBeneficiaryId ? 'opacity-50 pointer-events-none grayscale' : ''}`}>
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <Phone className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Contatos e Responsáveis</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="md:col-span-2"><label className={labelClass}>Responsável (Obrigatório se menor)</label><input type="text" value={newBeneficiary.guardian || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, guardian: e.target.value })} className={inputClass} placeholder="Nome do pai/mãe ou tutor" /></div>
                                                <div><label className={labelClass}>Contato Principal (Obrigatório)</label><input type="text" required value={newBeneficiary.contact || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, contact: maskPhone(e.target.value) })} className={inputClass} placeholder="(85) 9 0000-0000" /></div>
                                                <div><label className={labelClass}>Contato Alternativo</label><input type="text" value={newBeneficiary.contact2 || ''} onChange={e => setNewBeneficiary({ ...newBeneficiary, contact2: maskPhone(e.target.value) })} className={inputClass} placeholder="(85) 9 0000-0000" /></div>
                                            </div>
                                        </section>

                                        <div className="flex gap-4 pt-6 border-t border-emerald-50 print:hidden">
                                            <button type="button" onClick={() => window.print()} className="flex-1 py-4 rounded-xl bg-indigo-50 text-indigo-700 font-black uppercase tracking-widest hover:bg-indigo-100 transition-all flex items-center justify-center gap-2">
                                                <Printer className="w-5 h-5" /> Imprimir Ficha
                                            </button>
                                        </div>


                                    </form>
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'courses':
                return (
                    <div className="space-y-10 animate-in slide-in-from-bottom-4 duration-300">
                        <header className="flex flex-col md:flex-row md:justify-between md:items-end border-b border-emerald-100 pb-8 gap-6">
                            <div><h2 className={pageTitleClass}>Cursos</h2><p className={pageSubTitleClass}>Turmas e oficinas do complexo.</p></div>
                            <div className="flex flex-wrap items-center gap-4">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
                                    <input
                                        type="text"
                                        placeholder="Buscar curso..."
                                        value={searchCourse}
                                        onChange={(e) => setSearchCourse(e.target.value)}
                                        className={`${inputClass} pl-12 py-2.5 rounded-xl`}
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[10px] font-black text-emerald-800/40 uppercase mb-1 tracking-widest">Especialidade</label>
                                    <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)} className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 outline-none">
                                        <option value="">Todas</option>
                                        {COURSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                    </select>
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[10px] font-black text-emerald-800/40 uppercase mb-1 tracking-widest">Mês Referência</label>
                                    <input
                                        type="month"
                                        value={filterMonth}
                                        onChange={(e) => setFilterMonth(e.target.value)}
                                        className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2 text-xs font-bold text-emerald-950 outline-none h-[38px]"
                                    />
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[10px] font-black text-emerald-800/40 uppercase mb-1 tracking-widest">Turno</label>
                                    <select value={filterShift} onChange={e => setFilterShift(e.target.value)} className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 outline-none">
                                        <option value="">Todos</option>
                                        <option value="Manhã">Manhã</option>
                                        <option value="Tarde">Tarde</option>
                                        <option value="Noite">Noite</option>
                                    </select>
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[10px] font-black text-emerald-800/40 uppercase mb-1 tracking-widest">Situação</label>
                                    <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 outline-none">
                                        <option value="">Todas</option>
                                        <option value="Aguardando inscrições">Aguardando</option>
                                        <option value="Inscrições abertas">Abertas</option>
                                        <option value="Em andamento">Em andamento</option>
                                        <option value="Concluido">Concluído</option>
                                        <option value="Suspenso">Suspenso</option>
                                    </select>
                                </div>
                                <div className="flex flex-col">
                                    <label className="text-[10px] font-black text-emerald-800/40 uppercase mb-1 tracking-widest">Executora</label>
                                    <select value={filterExecutor} onChange={e => setFilterExecutor(e.target.value)} className="bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2.5 text-xs font-bold text-emerald-950 outline-none">
                                        <option value="">Todas</option>
                                        <option value="IMH">IMH</option>
                                        <option value="IAC">IAC</option>
                                        <option value="EGSIDB">EGSIDB</option>
                                        <option value="SENAI">SENAI</option>
                                    </select>
                                </div>
                                <button onClick={() => { setEditingCourseId(null); setConflictError(null); setNewCourse({ daysOfWeek: [], vacancies: 0, category: 'Diversos', executor: '', status: 'Aguardando inscrições', teacher: '' }); setIsCourseModalOpen(true); }} className="flex items-center gap-3 px-8 py-4 bg-emerald-900 text-white rounded-2xl text-xs font-black hover:bg-emerald-950 transition-all shadow-xl uppercase tracking-widest self-end"><Plus className="w-4 h-4" /> Abrir Turma</button>
                            </div>
                        </header>
                        <DataTable<Course>
                            data={filteredCourses}
                            columns={[
                                {
                                    header: 'Oficina / Especialidade', accessor: (c) => (
                                        <div className="flex flex-col">
                                            <div className="flex items-center gap-2">
                                                <p className="font-black text-emerald-950 text-lg leading-tight">{c.name}</p>
                                                <button
                                                    onClick={() => handleToggleCertification(c.id)}
                                                    className={`group relative transition-all duration-300 ${c.status === 'Certificado' ? 'text-emerald-500 scale-110' : 'text-slate-300 hover:text-emerald-400 hover:scale-105'}`}
                                                    title={c.status === 'Certificado' ? 'Certificado (Clique para remover)' : 'Marcar como Certificado'}
                                                >
                                                    <Award className="w-5 h-5" strokeWidth={c.status === 'Certificado' ? 2.5 : 2} />
                                                    {c.status === 'Certificado' && (
                                                        <span className="absolute -top-1 -right-1 flex h-2 w-2">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                            <div className="relative inline-block w-fit group">
                                                <select
                                                    value={c.category}
                                                    onChange={(e) => handleQuickUpdateCourse(c.id, 'category', e.target.value)}
                                                    className="mt-1 bg-transparent text-[10px] font-black text-emerald-600 uppercase outline-none cursor-pointer border-b border-transparent hover:border-emerald-200 transition-all appearance-none pr-4"
                                                >
                                                    {COURSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                </select>
                                                <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 text-emerald-600 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
                                            </div>
                                        </div>
                                    )
                                },
                                {
                                    header: 'Cronograma', accessor: (c) => (
                                        <div className="text-xs font-semibold flex flex-col gap-2">
                                            <div>
                                                <p className="font-black text-emerald-900 uppercase text-sm">{c.schedule}</p>
                                                <p className="text-emerald-700/50">{c.daysOfWeek.join(', ')}</p>
                                                <div className="flex items-center gap-1 mt-1 text-[11px] text-emerald-700 font-mono bg-emerald-50 px-2 py-1 rounded-md w-fit font-medium">
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {formatDate(c.startDate)} à {formatDate(c.endDate)}
                                                </div>
                                            </div>
                                            {renderShiftBadge(c.schedule)}
                                        </div>
                                    )
                                },
                                {
                                    header: 'Executora', accessor: (c) => (
                                        <select
                                            value={c.executor}
                                            onChange={(e) => handleQuickUpdateCourse(c.id, 'executor', e.target.value)}
                                            className="bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-xl text-[10px] font-black uppercase tracking-widest px-3 py-1.5 outline-none appearance-none cursor-pointer"
                                        >
                                            <option value="">Selecione...</option>
                                            <option value="IMH">IMH</option>
                                            <option value="IAC">IAC</option>
                                            <option value="EGSIDB">EGSIDB</option>
                                            <option value="SENAI">SENAI</option>
                                        </select>
                                    )
                                },
                                {
                                    header: 'Situação', accessor: (c) => (
                                        <select
                                            value={c.status}
                                            onChange={(e) => handleQuickUpdateCourse(c.id, 'status', e.target.value as Course['status'])}
                                            className={`px-3 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-wider shadow-sm outline-none transition-all cursor-pointer appearance-none text-center min-w-[140px] ${c.status === 'Inscrições abertas' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                c.status === 'Em andamento' ? 'bg-emerald-900 text-white border-emerald-950' :
                                                    c.status === 'Aguardando inscrições' ? 'bg-slate-50 text-slate-500 border-slate-200' :
                                                        c.status === 'Certificado' ? 'bg-emerald-100 text-emerald-700 border-emerald-300' :
                                                            'bg-emerald-950 text-emerald-400 border-black'
                                                }`}
                                        >
                                            <option value="Aguardando inscrições">Aguardando</option>
                                            <option value="Inscrições abertas">Abertas</option>
                                            <option value="Em andamento">Em andamento</option>
                                            <option value="Concluido">Concluído</option>
                                            <option value="Suspenso">Suspenso</option>
                                            <option value="Certificado">Certificado</option>
                                        </select>
                                    )
                                },
                                {
                                    header: 'Alunos / Ranking', accessor: (c) => (
                                        <button
                                            onClick={() => {
                                                const courseStudents = beneficiaries
                                                    .filter(b => b.enrollments.some(e => e.courseId === c.id))
                                                    .sort(compareBeneficiaries);

                                                setDashboardModalData({
                                                    title: `Alunos: ${c.name}`,
                                                    type: 'beneficiary',
                                                    printList: courseStudents,
                                                    items: courseStudents.map(s => {
                                                        const enrollment = s.enrollments.find(e => e.courseId === c.id);
                                                        return {
                                                            id: s.id,
                                                            mainText: s.name,
                                                            subText: `${s.score || 0} pontos • ${s.contact || 'Sem contato'}`,
                                                            status: enrollment?.status || s.status
                                                        };
                                                    })
                                                });
                                                setIsDashboardModalOpen(true);
                                            }}
                                            className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100 hover:bg-indigo-100 transition-all group"
                                        >
                                            <Users2 className="w-4 h-4" />
                                            <span className="text-[10px] font-black uppercase">Ver Lista</span>
                                        </button>
                                    )
                                },
                                { header: 'Vagas', accessor: (c) => (<span className="bg-emerald-950 text-white px-3 py-1 rounded-lg text-[10px] font-black">{c.vacancies}</span>) }
                            ]}
                            onEdit={openEditCourse}
                            onDelete={handleDeleteCourse}
                        />

                        {/* Modal de Curso */}
                        {isCourseModalOpen && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-50 flex items-center justify-center p-6">
                                <div className="bg-white rounded-[3rem] w-full max-w-4xl shadow-2xl overflow-hidden max-h-[95vh] flex flex-col animate-in zoom-in-95 duration-200">
                                    <div className="p-10 bg-emerald-950 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                                        <div><h3 className="text-3xl font-black tracking-tighter">{editingCourseId ? 'Editar Turma' : 'Nova Turma'}</h3><p className="text-emerald-400 font-bold text-xs uppercase tracking-widest mt-2">João XXIII</p></div>
                                        <div className="flex items-center gap-4 w-full md:w-auto">
                                            <button onClick={closeCourseModal} className="px-6 py-4 rounded-2xl bg-emerald-900/50 hover:bg-emerald-800 text-emerald-200 text-[10px] font-black uppercase tracking-widest transition-all">Cancelar</button>
                                            <button form="course-form" type="submit" className="flex-1 md:flex-none flex items-center justify-center gap-3 px-10 py-4 bg-emerald-400 text-emerald-950 rounded-2xl text-[10px] font-black uppercase hover:bg-white transition-all"><Save className="w-4 h-4" />Salvar</button>
                                        </div>
                                    </div>
                                    <form id="course-form" onSubmit={handleSaveCourse} className="p-10 overflow-y-auto space-y-10 bg-white">
                                        {conflictError && (
                                            <div className="bg-red-50 border-2 border-red-200 p-6 rounded-[2rem] flex items-start gap-4 animate-in slide-in-from-top-4 duration-300">
                                                <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
                                                <div><p className="text-red-700 font-black text-xs uppercase tracking-widest mb-1">Bloqueio de Agenda</p><p className="text-red-600/80 text-sm font-bold leading-relaxed">{conflictError}</p></div>
                                            </div>
                                        )}
                                        <section className="space-y-6">
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <BookOpen className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Informações da Atividade</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div><label className={labelClass}>Título do Curso</label><input type="text" required value={newCourse.name || ''} onChange={e => setNewCourse({ ...newCourse, name: e.target.value })} className={inputClass} placeholder="Ex: Informática" /></div>
                                                <div><label className={labelClass}>Situação</label><select required value={newCourse.status || 'Aguardando inscrições'} onChange={e => setNewCourse({ ...newCourse, status: e.target.value as Course['status'] })} className={inputClass}><option value="Aguardando inscrições">Aguardando inscrições</option><option value="Inscrições abertas">Inscrições abertas</option><option value="Em andamento">Em andamento</option><option value="Concluido">Concluído</option><option value="Suspenso">Suspenso</option><option value="Certificado">Certificado</option></select></div>
                                                <div>
                                                    <label className={labelClass}>Categoria</label>
                                                    <select required value={newCourse.category || 'Diversos'} onChange={e => {
                                                        const cat = e.target.value;
                                                        const defaultVacancies = cat === 'Inclusão digital' ? 30 : 20;
                                                        setNewCourse({ ...newCourse, category: cat, vacancies: defaultVacancies });
                                                    }} className={inputClass}>
                                                        {COURSE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className={labelClass}>Executora</label>
                                                    <select required value={newCourse.executor || ''} onChange={e => setNewCourse({ ...newCourse, executor: e.target.value })} className={inputClass}>
                                                        <option value="">Selecione a executora...</option>
                                                        <option value="IMH">IMH</option>
                                                        <option value="IAC">IAC</option>
                                                        <option value="EGSIDB">EGSIDB</option>
                                                        <option value="SENAI">SENAI</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </section>
                                        <section className="space-y-6">
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <Calendar className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Período e Carga Horária</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <div><label className={labelClass}>Data de Início</label><input type="date" required value={newCourse.startDate || ''} onChange={e => setNewCourse({ ...newCourse, startDate: e.target.value })} className={inputClass} /></div>
                                                <div><label className={labelClass}>Data de Término</label><input type="date" required value={newCourse.endDate || ''} onChange={e => setNewCourse({ ...newCourse, endDate: e.target.value })} className={inputClass} /></div>
                                                <div><label className={labelClass}>Carga Horária</label><input type="text" required value={newCourse.workload || ''} onChange={e => setNewCourse({ ...newCourse, workload: e.target.value })} className={inputClass} placeholder="Ex: 40H" /></div>
                                            </div>
                                        </section>
                                        <section className="space-y-6">
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <Clock className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Cronograma e Local</h4>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div><label className={labelClass}>Horário</label><input type="text" required value={newCourse.schedule || ''} onChange={e => { setNewCourse({ ...newCourse, schedule: e.target.value }); setConflictError(null); }} className={inputClass} placeholder="Ex: 14:00 - 16:00" /></div>
                                                <div className="flex flex-col"><label className={labelClass}>Dias da Semana</label><div className="flex flex-wrap gap-2">{['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].map(day => (<button key={day} type="button" onClick={() => { toggleDay(day); setConflictError(null); }} className={`px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${newCourse.daysOfWeek?.includes(day) ? 'bg-emerald-900 text-white shadow-lg' : 'bg-emerald-50 text-emerald-800/40 hover:bg-emerald-100'}`}>{day.substring(0, 3)}</button>))}</div></div>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <div><label className={labelClass}>Nº de Vagas</label><input type="number" required value={newCourse.vacancies || ''} onChange={e => setNewCourse({ ...newCourse, vacancies: Number(e.target.value) })} className={inputClass} /></div>
                                                <div className="md:col-span-2"><label className={labelClass}>Sala / Ambiente</label><select required value={newCourse.roomId || ''} onChange={e => { setNewCourse({ ...newCourse, roomId: e.target.value }); setConflictError(null); }} className={inputClass}><option value="">Selecione o local...</option>{rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
                                            </div>
                                        </section>
                                        <section className="space-y-6">
                                            <div className="flex items-center gap-3 border-b border-emerald-50 pb-3">
                                                <Users className="w-5 h-5 text-emerald-600" />
                                                <h4 className="text-lg font-black text-emerald-950 tracking-tight">Responsável Técnico</h4>
                                            </div>
                                            <div className="grid grid-cols-1">
                                                <div><label className={labelClass}>Instrutor(a) / Professor(a)</label><input type="text" required value={newCourse.teacher || ''} onChange={e => setNewCourse({ ...newCourse, teacher: e.target.value })} className={inputClass} placeholder="Nome do profissional" /></div>
                                            </div>
                                        </section>
                                    </form>
                                </div>
                            </div>
                        )}

                        {/* Modal de Lista de Alunos */}
                        {isStudentListModalOpen && selectedCourseForStudents && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-md z-[60] flex items-center justify-center p-6">
                                <div className="bg-white rounded-[3rem] w-full max-w-4xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] print:hidden">
                                    <div className="p-10 bg-indigo-900 text-white flex justify-between items-center flex-shrink-0">
                                        <div className="flex items-center gap-4">
                                            <div className="p-3 bg-indigo-800 rounded-2xl"><BookOpen className="w-6 h-6 text-indigo-400" /></div>
                                            <div>
                                                <h3 className="text-2xl font-black tracking-tight">{selectedCourseForStudents.name}</h3>
                                                <p className="text-indigo-300 font-bold text-xs uppercase tracking-widest">{selectedCourseForStudents.schedule} • {selectedCourseForStudents.daysOfWeek.join(', ')}</p>
                                            </div>
                                        </div>
                                        <button onClick={() => { setIsStudentListModalOpen(false); setSelectedCourseForStudents(null); }} className="p-3 rounded-2xl bg-indigo-800/50 hover:bg-indigo-800 text-indigo-100 transition-all"><X className="w-6 h-6" /></button>
                                    </div>
                                    <div className="p-8 overflow-y-auto flex-1 bg-slate-50">
                                        {/* Bulk Actions Bar */}
                                        {selectedStudentIds.length > 0 && (
                                            <div className="mb-4 bg-indigo-100 p-3 rounded-xl flex items-center justify-between animate-in slide-in-from-top-2">
                                                <span className="text-xs font-bold text-indigo-900 ml-2">{selectedStudentIds.length} alunos selecionados</span>
                                                <div className="flex gap-2">
                                                    {selectedCourseForStudents.status === 'Certificado' && (
                                                        <button onClick={() => handleBulkStatusChange('Concluído')} className="px-3 py-1.5 bg-white text-indigo-700 rounded-lg text-[10px] font-black uppercase hover:bg-indigo-50 border border-indigo-200">
                                                            Certificar
                                                        </button>
                                                    )}
                                                    <button onClick={() => handleBulkStatusChange('Cursando')} className="px-3 py-1.5 bg-white text-emerald-700 rounded-lg text-[10px] font-black uppercase hover:bg-emerald-50 border border-emerald-200">
                                                        Cursando
                                                    </button>
                                                    <button onClick={() => handleBulkStatusChange('Desistente')} className="px-3 py-1.5 bg-white text-slate-600 rounded-lg text-[10px] font-black uppercase hover:bg-slate-50 border border-slate-200">
                                                        Desistente
                                                    </button>
                                                    <button onClick={handleBulkRemoveStore} className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-[10px] font-black uppercase hover:bg-red-600">
                                                        Remover
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-slate-200">
                                                    <th className="pb-4 pl-4 w-10">
                                                        <input
                                                            type="checkbox"
                                                            className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                            checked={
                                                                beneficiaries.filter(b => b.enrollments.some(e => e.courseId === selectedCourseForStudents.id)).length > 0 &&
                                                                selectedStudentIds.length === beneficiaries.filter(b => b.enrollments.some(e => e.courseId === selectedCourseForStudents.id)).length
                                                            }
                                                            onChange={() => handleSelectAllStudents(beneficiaries.filter(b => b.enrollments.some(e => e.courseId === selectedCourseForStudents.id)))}
                                                        />
                                                    </th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest pl-2">Nome do Aluno</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">CPF</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Idade</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Contato</th>
                                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {beneficiaries
                                                    .filter(b => b.enrollments.some(e => e.courseId === selectedCourseForStudents.id))
                                                    .map((student, idx) => (
                                                        <tr key={idx} className={`group border-b border-slate-50 last:border-0 transition-colors ${selectedStudentIds.includes(student.id) ? 'bg-indigo-50/50' : 'hover:bg-white'}`}>
                                                            <td className="py-4 pl-4">
                                                                <input
                                                                    type="checkbox"
                                                                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                                                    checked={selectedStudentIds.includes(student.id)}
                                                                    onChange={() => handleToggleSelectStudent(student.id)}
                                                                />
                                                            </td>
                                                            <td className="py-4 pl-2 font-bold text-slate-700">{student.name}</td>
                                                            <td className="py-4 text-xs font-mono text-slate-500">{student.cpf}</td>
                                                            <td className="py-4 text-xs font-bold text-slate-600">{student.age} anos</td>
                                                            <td className="py-4 text-xs font-semibold text-emerald-700">{student.contact}</td>
                                                            <td className="py-4 flex items-center gap-2">
                                                                <select
                                                                    className={`px-2 py-1 rounded-md text-[9px] font-black uppercase outline-none border border-slate-200 cursor-pointer transition-all ${student.enrollments.find(e => e.courseId === selectedCourseForStudents.id)?.status === 'Cursando'
                                                                        ? 'bg-emerald-100 text-emerald-800'
                                                                        : student.enrollments.find(e => e.courseId === selectedCourseForStudents.id)?.status === 'Concluído'
                                                                            ? 'bg-blue-100 text-blue-800'
                                                                            : 'bg-red-100 text-red-800'
                                                                        }`}
                                                                    value={student.enrollments.find(e => e.courseId === selectedCourseForStudents.id)?.status}
                                                                    onChange={(e) => handleUpdateEnrollmentStatus(student.id, selectedCourseForStudents.id, e.target.value as any)}
                                                                >
                                                                    <option value="Cursando">Cursando</option>
                                                                    {selectedCourseForStudents.status === 'Certificado' && (
                                                                        <option value="Concluído">Certificado</option>
                                                                    )}
                                                                    <option value="Desistente">Desistente</option>
                                                                </select>
                                                                <button
                                                                    onClick={() => handleRemoveStudentFromCourse(student.id, selectedCourseForStudents.id)}
                                                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                                    title="Remover aluno da turma"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                        {beneficiaries.filter(b => b.enrollments.some(e => e.courseId === selectedCourseForStudents.id && e.status !== 'Desistente')).length === 0 && (
                                            <div className="text-center py-10">
                                                <p className="text-slate-400 font-bold text-sm">Nenhum aluno matriculado nesta turma.</p>
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-6 bg-white border-t border-slate-100 flex justify-end">
                                        <button onClick={() => window.print()} className="px-6 py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold uppercase tracking-widest hover:bg-slate-200 transition-all flex items-center gap-2">
                                            <FileBarChart className="w-4 h-4" /> Imprimir Lista
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                );
            case 'rooms':
                return (
                    <div className="space-y-10 animate-in slide-in-from-bottom-4 duration-300">
                        <header className="border-b border-emerald-100 pb-8"><h2 className={pageTitleClass}>Salas</h2><p className={pageSubTitleClass}>Gestão de ambientes e atividades em execução.</p></header>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                            {rooms.map((r) => {
                                const roomCourses = courses.filter(c => c.roomId === r.id);
                                const isExpanded = expandedRoomCourses[r.id];
                                return (
                                    <div key={r.id} className="bg-white rounded-[2.5rem] border border-emerald-100 shadow-sm hover:shadow-xl transition-all group relative overflow-hidden flex flex-col">
                                        <div className="p-8 flex-1">
                                            <div className="flex justify-between items-start mb-6">
                                                <div className="p-4 bg-emerald-50 rounded-2xl text-emerald-700 group-hover:bg-emerald-900 group-hover:text-white transition-all">
                                                    {r.name.toLowerCase().includes('informática') ? <Monitor className="w-6 h-6" /> : r.name.toLowerCase().includes('robótica') ? <Layers className="w-6 h-6" /> : <Layout className="w-6 h-6" />}
                                                </div>
                                                <div className="relative room-actions-menu">
                                                    <button onClick={() => setActiveRoomMenuId(activeRoomMenuId === r.id ? null : r.id)} className="p-2 rounded-xl text-emerald-400 hover:bg-emerald-50 transition-all"><MoreVertical className="w-5 h-5" /></button>
                                                    {activeRoomMenuId === r.id && (
                                                        <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-emerald-100 rounded-2xl shadow-2xl z-20 overflow-hidden">
                                                            <button onClick={() => { setEditingRoom(r); setActiveRoomMenuId(null); }} className="w-full text-left px-5 py-3.5 text-[10px] font-black text-emerald-900 hover:bg-emerald-50 flex items-center gap-3 uppercase tracking-widest border-b border-emerald-50"><Edit3 className="w-4 h-4" /> Info</button>
                                                            {r.observation && <button onClick={() => handleDeleteObservation(r.id)} className="w-full text-left px-5 py-3.5 text-[10px] font-black text-red-600 hover:bg-red-50 flex items-center gap-3 uppercase tracking-widest"><Trash2 className="w-4 h-4" /> Limpar</button>}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <h3 className="text-xl font-black text-emerald-950 mb-6">{r.name}</h3>

                                            {/* Botão de Acionamento para Turmas */}
                                            <button
                                                onClick={() => toggleRoomCourses(r.id)}
                                                className={`w-full mb-6 py-3 px-5 rounded-2xl flex items-center justify-between group transition-all border ${isExpanded ? 'bg-emerald-900 text-white border-emerald-950' : 'bg-white text-emerald-900 border-emerald-100 hover:bg-emerald-50'}`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <BookOpen className={`w-4 h-4 ${isExpanded ? 'text-emerald-400' : 'text-emerald-600'}`} />
                                                    <span className="text-[10px] font-black uppercase tracking-widest">Atividades</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className={`text-[10px] font-black ${isExpanded ? 'text-emerald-300' : 'text-emerald-400/60'}`}>{roomCourses.length}</span>
                                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                </div>
                                            </button>

                                            {/* Seção de Cursos na Sala (Condicional) com Barra de Rolagem */}
                                            {isExpanded && (
                                                <div className="animate-in slide-in-from-top-2 duration-200">
                                                    {roomCourses.length === 0 ? (
                                                        <div className="p-4 bg-slate-50 border border-dashed border-slate-200 rounded-2xl">
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase text-center">Nenhum curso alocado</p>
                                                        </div>
                                                    ) : (
                                                        <div className="space-y-3 max-h-[320px] overflow-y-auto pr-2 custom-scrollbar">
                                                            {roomCourses.map(c => (
                                                                <div key={c.id} className="p-4 bg-emerald-50/30 border border-emerald-100/50 rounded-2xl hover:bg-white hover:border-emerald-500 transition-all">
                                                                    <p className="font-black text-emerald-900 text-sm mb-2">{c.name}</p>
                                                                    <div className="space-y-1.5">
                                                                        <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-600/70 uppercase">
                                                                            <Clock className="w-3 h-3" /> {c.schedule}
                                                                        </div>
                                                                        <div className="flex items-center gap-2 text-[9px] font-bold text-emerald-600/70 uppercase">
                                                                            <Calendar className="w-3 h-3" /> {c.daysOfWeek.join(', ')}
                                                                        </div>
                                                                        <div className="flex items-center gap-2 text-[10px] font-black text-emerald-800 uppercase tracking-tighter mt-2 pt-2 border-t border-emerald-200">
                                                                            <Timer className="w-3.5 h-3.5 text-emerald-600" /> {formatDate(c.startDate)} — {formatDate(c.endDate)}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="px-8 pb-8 mt-auto flex gap-3">
                                            <button onClick={() => r.observation ? setViewingRoomObs(r) : setEditingRoom(r)} className={`flex-1 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 ${r.observation ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-slate-50 text-slate-400 border border-dashed border-slate-200 hover:bg-white hover:text-emerald-600 hover:border-emerald-600'}`}>
                                                {r.observation ? <><Eye className="w-3.5 h-3.5" />Ver Notas</> : <><Plus className="w-3.5 h-3.5" />Notas</>}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {editingRoom && (
                            <div className="fixed inset-0 bg-emerald-950/40 backdrop-blur-md z-[60] flex items-center justify-center p-6"><div className="bg-white rounded-[3rem] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"><div className="p-10 bg-emerald-50 border-b border-emerald-100 flex justify-between items-center flex-shrink-0"><div><h3 className="text-2xl font-black text-emerald-950">Observação</h3><p className="text-[10px] font-black text-emerald-600 uppercase mt-1">{editingRoom.name}</p></div><button onClick={() => setEditingRoom(null)} className="p-3 rounded-2xl hover:bg-white text-emerald-400 transition-all"><X className="w-6 h-6" /></button></div><form onSubmit={handleUpdateRoomObservation} className="p-10 space-y-8"><div><label className={labelClass}>Conteúdo</label><textarea value={editingRoom.observation || ''} onChange={e => setEditingRoom({ ...editingRoom, observation: e.target.value })} className={`${inputClass} min-h-[180px] resize-none text-base`} required /></div><div className="flex gap-4"><button type="button" onClick={() => setEditingRoom(null)} className="flex-1 py-4 font-black text-xs uppercase tracking-widest hover:bg-emerald-50 rounded-2xl transition-all">Cancelar</button><button type="submit" className="flex-1 py-4 bg-emerald-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-emerald-950 transition-all">Salvar</button></div></form></div></div>
                        )}
                        {viewingRoomObs && (
                            <div className="fixed inset-0 bg-emerald-950/60 backdrop-blur-xl z-[60] flex items-center justify-center p-6"><div className="bg-white rounded-[3.5rem] w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col"><div className="p-10 bg-emerald-950 text-white flex justify-between items-center flex-shrink-0"><div><h3 className="text-2xl font-black">Informações</h3><p className="text-emerald-400 text-[10px] font-black uppercase mt-2">{viewingRoomObs.name}</p></div><button onClick={() => setViewingRoomObs(null)} className="p-3 rounded-2xl bg-emerald-900 hover:bg-emerald-800 text-emerald-100 transition-all"><X className="w-6 h-6" /></button></div><div className="p-12"><div className="bg-emerald-50 border-2 border-emerald-100 p-10 rounded-[2.5rem]"><p className="text-emerald-900 leading-relaxed font-bold italic text-lg whitespace-pre-wrap">{viewingRoomObs.observation}</p></div><button onClick={() => setViewingRoomObs(null)} className="w-full mt-10 py-5 bg-emerald-900 text-white rounded-2xl font-black text-xs uppercase tracking-[0.25em] transition-all">Fechar</button></div></div></div>
                        )}
                    </div>
                );
            case 'schedule':
                const today = new Date();
                const currentDay = today.getDay(); // 0 = Domingo, 1 = Segunda, ...
                const diff = today.getDate() - currentDay + (currentDay === 0 ? -6 : 1); // Ajusta para Segunda-feira da semana atual
                const monday = new Date(today.setDate(diff));

                const weekDays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].map((dayName, index) => {
                    const date = new Date(monday);
                    date.setDate(monday.getDate() + index);
                    return {
                        name: dayName,
                        date: date,
                        formattedDate: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date)
                    };
                });

                return (
                    <div className="space-y-2 animate-in slide-in-from-bottom-4 duration-300 h-[calc(100vh-140px)] flex flex-col">
                        <header className="border-b border-emerald-100 pb-2 flex justify-between items-end flex-shrink-0 print:hidden">
                            <div>
                                <style>{`
                  @media print {
                    @page { size: landscape; margin: 10mm; }
                    body { -webkit-print-color-adjust: exact; }
                  }
                `}</style>
                                <h2 className="text-xl font-black text-emerald-950 tracking-tight">Cronograma Semanal</h2>
                                <p className="text-emerald-800/70 font-semibold text-[10px] mt-0.5">Visão compacta - Semana de {weekDays[0].formattedDate} a {weekDays[4].formattedDate}</p>
                            </div>
                            <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-emerald-950 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-900 transition-all">
                                <Printer className="w-4 h-4" /> Imprimir
                            </button>
                        </header>

                        <div className="hidden print:block mb-4">
                            <h1 className="text-2xl font-black text-black">Cronograma de Aulas — Cozinha</h1>
                            <p className="text-sm font-bold text-slate-600">Semana: {weekDays[0].formattedDate} a {weekDays[4].formattedDate}</p>
                        </div>

                        {/* Visualização de Tabela para Impressão (Grid Fixo) */}
                        <div className="hidden print:block w-full border border-black h-full">
                            <div className="grid grid-cols-6 border-b border-black">
                                <div className="p-2 border-r border-black bg-slate-100 font-black text-xs uppercase flex items-center justify-center">Horário</div>
                                {weekDays.map(day => (
                                    <div key={day.name} className="p-2 border-r last:border-r-0 border-black font-black text-xs uppercase text-center bg-slate-100">
                                        {day.name} <span className="block text-[10px] font-normal">{day.formattedDate}</span>
                                    </div>
                                ))}
                            </div>
                            {['Manhã', 'Tarde', 'Noite'].map((shift) => (
                                <div key={shift} className="grid grid-cols-6 border-b last:border-b-0 border-black flex-1 min-h-[160px]">
                                    <div className="p-2 border-r border-black font-black text-xs uppercase flex items-center justify-center bg-slate-50 rotate-180 text-vertical-lr writing-mode-vertical">
                                        <span className="rotate-90 whitespace-nowrap">{shift}</span>
                                    </div>
                                    {weekDays.map(day => {
                                        const dayPrefix = day.name.substring(0, 3);
                                        const cellCourses = courses.filter(c => {
                                            const hasDay = c.daysOfWeek.some(d => d.startsWith(dayPrefix));
                                            const cShift = calculateShift(c.schedule);

                                            const courseStart = new Date(c.startDate);
                                            const courseEnd = new Date(c.endDate);
                                            courseStart.setHours(0, 0, 0, 0);
                                            courseEnd.setHours(0, 0, 0, 0);
                                            const columnDate = new Date(day.date);
                                            columnDate.setHours(0, 0, 0, 0);

                                            return hasDay && cShift === shift && columnDate >= courseStart && columnDate <= courseEnd;
                                        });

                                        return (
                                            <div key={day.name + shift} className="p-1 border-r last:border-r-0 border-black flex flex-col gap-1">
                                                {cellCourses.map(c => {
                                                    const room = rooms.find(r => r.id === c.roomId);
                                                    const studentCount = beneficiaries.filter(b => b.enrollments.some(e => e.courseId === c.id && e.status !== 'Desistente')).length;
                                                    return (
                                                        <div key={c.id} className="border border-black p-1.5 rounded-sm bg-slate-50/50">
                                                            <div className="font-bold text-xs leading-tight mb-1">{c.name}</div>
                                                            <div className="flex justify-between items-center">
                                                                <span className="text-[10px] font-mono font-bold">{c.schedule}</span>
                                                                <span className="text-[10px] font-black bg-black text-white px-1.5 py-0.5 rounded-sm">{studentCount} alunos</span>
                                                            </div>
                                                            <div className="text-[9px] italic text-right mt-1">{room?.name.replace('Sala de ', '')}</div>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                        </div>

                        {/* Visualização Original (Tela) */}
                        <div className="flex-1 bg-white rounded-3xl border border-emerald-100 shadow-sm overflow-hidden flex flex-col print:hidden">
                            {/* Header dos Dias */}
                            <div className="grid grid-cols-5 border-b border-emerald-100 bg-emerald-50/50">
                                {weekDays.map(day => (
                                    <div key={day.name} className="py-2 text-center text-[9px] font-black text-emerald-900 uppercase tracking-[0.2em]">
                                        {day.name} <span className="block text-[8px] text-emerald-600/60 font-mono tracking-tight">{day.formattedDate}</span>
                                    </div>
                                ))}
                            </div>

                            {/* Grid de Conteúdo */}
                            <div className="flex-1 grid grid-cols-5 divide-x divide-emerald-50 overflow-y-auto p-1 bg-slate-50/50">
                                {weekDays.map(day => {
                                    const dayPrefix = day.name.substring(0, 3);
                                    // Filtra cursos que ocorrem neste dia da semana E cujas datas (início/fim) englobam a data atual da coluna
                                    const dayCourses = courses
                                        .filter(c => {
                                            const hasDay = c.daysOfWeek.some(d => d.startsWith(dayPrefix));
                                            const courseStart = new Date(c.startDate);
                                            const courseEnd = new Date(c.endDate);
                                            // Zera as horas para comparar apenas as datas
                                            courseStart.setHours(0, 0, 0, 0);
                                            courseEnd.setHours(0, 0, 0, 0);
                                            const columnDate = new Date(day.date);
                                            columnDate.setHours(0, 0, 0, 0);

                                            return hasDay && columnDate >= courseStart && columnDate <= courseEnd;
                                        })
                                        .sort((a, b) => a.schedule.localeCompare(b.schedule));

                                    return (
                                        <div key={day.name} className="flex flex-col h-full divide-y divide-emerald-50 bg-white">
                                            {['Manhã', 'Tarde', 'Noite'].map(shift => {
                                                const shiftCourses = dayCourses.filter(c => calculateShift(c.schedule) === shift);

                                                return (
                                                    <div key={shift} className="flex-1 p-1.5 flex flex-col gap-1.5 min-h-[140px] hover:bg-slate-50 transition-colors">
                                                        {/* Shift Label */}
                                                        <div className="text-[7px] uppercase font-black text-slate-300 text-center tracking-[0.2em] select-none py-0.5">
                                                            {shift}
                                                        </div>

                                                        {shiftCourses.length === 0 ? (
                                                            <div className="flex-1 flex items-center justify-center opacity-10">
                                                                <Minus className="w-4 h-4 text-slate-400" />
                                                            </div>
                                                        ) : (
                                                            shiftCourses.map(c => {
                                                                const room = rooms.find(r => r.id === c.roomId);
                                                                const statusColor = c.status === 'Em andamento' ? 'bg-emerald-500' : 'bg-slate-300';

                                                                return (
                                                                    <div key={c.id} className="bg-white border border-slate-100 p-2 rounded-xl hover:border-emerald-400 hover:shadow-md hover:-translate-y-0.5 transition-all group relative overflow-hidden">
                                                                        <div className={`absolute left-0 top-0 bottom-0 w-1 ${shift === 'Manhã' ? 'bg-amber-400' : shift === 'Tarde' ? 'bg-orange-500' : 'bg-indigo-500'}`} />
                                                                        <div className="pl-2.5">
                                                                            <div className="flex items-center justify-between mb-1">
                                                                                <span className="text-[9px] font-black text-slate-500 tracking-tighter">{c.schedule.split(' - ')[0]}</span>
                                                                                <div className="flex gap-1">
                                                                                    <span className={`w-1.5 h-1.5 rounded-full ${statusColor}`} title={c.status} />
                                                                                </div>
                                                                            </div>
                                                                            <p className="text-[10px] font-bold text-emerald-950 leading-tight mb-1 line-clamp-2" title={c.name}>{c.name}</p>
                                                                            <div className="flex items-center gap-1 text-[8px] text-slate-400 font-medium mb-1">
                                                                                <MapPin className="w-2.5 h-2.5" />
                                                                                <span className="truncate">{room?.name.replace('Sala de ', '').replace('Multifuncional', 'Multi') || '—'}</span>
                                                                            </div>
                                                                            <div className="text-[7px] font-mono text-emerald-600/80 tracking-tight border-t border-slate-50 pt-1 mt-1">
                                                                                {formatDate(c.startDate)}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Legenda Compacta */}
                        <div className="flex gap-4 justify-center pb-1">
                            <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-amber-400" /><span className="text-[8px] font-bold text-slate-500 uppercase">Manhã</span></div>
                            <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-orange-500" /><span className="text-[8px] font-bold text-slate-500 uppercase">Tarde</span></div>
                            <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-indigo-500" /><span className="text-[8px] font-bold text-slate-500 uppercase">Noite</span></div>
                        </div>
                    </div>
                );
            case 'reports':
                return (
                    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-300">
                        <header className="border-b border-emerald-100 pb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-6">
                            <div>
                                <h2 className={pageTitleClass}>Relatórios</h2>
                                <p className={pageSubTitleClass}>Gestão administrativa e inteligência de dados.</p>
                            </div>
                            <div className="flex bg-slate-100/50 p-1.5 rounded-xl gap-1">
                                {[
                                    { id: 'inicial', label: 'Inicial' },
                                    { id: 'mensal', label: 'Mensal' },
                                    { id: 'anual', label: 'Anual' },

                                ].map(tab => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveReportTab(tab.id as any)}
                                        className={`px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all ${activeReportTab === tab.id
                                            ? 'bg-white text-emerald-900 shadow-sm'
                                            : 'text-slate-400 hover:text-emerald-700 hover:bg-white/50'
                                            }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </header>

                        {activeReportTab === 'inicial' && (
                            <div className="space-y-8">
                                {/* Metrics Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                                    {[
                                        { label: 'Total Cursando', value: beneficiaries.reduce((acc, b) => acc + (b.enrollments.filter(e => e.status === 'Cursando').length), 0), color: 'bg-blue-50 text-blue-700' },
                                        { label: 'Total Evasões', value: beneficiaries.reduce((acc, b) => acc + (b.enrollments.filter(e => e.status === 'Desistente').length), 0), color: 'bg-red-50 text-red-700' },
                                        { label: 'Total Concludentes', value: beneficiaries.reduce((acc, b) => acc + (b.enrollments.filter(e => e.status === 'Concluído').length), 0), color: 'bg-emerald-50 text-emerald-700' },
                                        { label: 'Cursos Finalizados', value: courses.filter(c => c.status === 'Concluido').length, color: 'bg-slate-50 text-slate-700' }
                                    ].map((metric, i) => (
                                        <div key={i} className={`p-6 rounded-3xl ${metric.color} bg-opacity-50 border border-white/50 shadow-sm`}>
                                            <p className="text-[10px] font-black uppercase tracking-widest opacity-70 mb-2">{metric.label}</p>
                                            <p className="text-4xl font-black">{metric.value}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Course List Table */}
                                <div className="bg-white rounded-[2.5rem] border border-emerald-100 p-8 shadow-sm">
                                    <h3 className="text-xl font-black text-emerald-950 mb-6">Inscrições por Curso</h3>
                                    <div className="overflow-hidden rounded-2xl border border-emerald-50">
                                        <table className="w-full text-left">
                                            <thead className="bg-emerald-50/50">
                                                <tr>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest">Curso</th>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest text-center">Início</th>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest text-center">Fim</th>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest text-center">Turno</th>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest text-right">Total Inscritos</th>
                                                    <th className="p-4 text-[10px] font-black text-emerald-800 uppercase tracking-widest text-right">Ativos (Cursando)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-emerald-50">
                                                {courses.map(c => {
                                                    const courseEnrollments = beneficiaries.flatMap(b => b.enrollments).filter(e => e.courseId === c.id);
                                                    const active = courseEnrollments.filter(e => e.status === 'Cursando').length;
                                                    return (
                                                        <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                                                            <td className="p-4 font-bold text-slate-700">{c.name}</td>
                                                            <td className="p-4 text-center text-xs font-semibold text-slate-500">{formatDate(c.startDate)}</td>
                                                            <td className="p-4 text-center text-xs font-semibold text-slate-500">{formatDate(c.endDate)}</td>
                                                            <td className="p-4 text-center">
                                                                <span className={`px-2 py-1 rounded-md text-[9px] font-black uppercase ${calculateShift(c.schedule) === 'Manhã' ? 'bg-amber-100 text-amber-700' :
                                                                    calculateShift(c.schedule) === 'Tarde' ? 'bg-orange-100 text-orange-700' :
                                                                        'bg-indigo-100 text-indigo-700'
                                                                    }`}>
                                                                    {calculateShift(c.schedule)}
                                                                </span>
                                                            </td>
                                                            <td className="p-4 text-right font-mono font-bold text-slate-600">{courseEnrollments.length}</td>
                                                            <td className="p-4 text-right font-mono font-bold text-emerald-600">{active}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="bg-emerald-900 text-white">
                                                <tr>
                                                    <td className="p-4 font-black uppercase tracking-widest text-xs">Total Geral</td>
                                                    <td colSpan={3} className="p-4"></td>
                                                    <td className="p-4 text-right font-black text-xs">
                                                        {courses.reduce((acc, c) => acc + beneficiaries.flatMap(b => b.enrollments).filter(e => e.courseId === c.id).length, 0)}
                                                    </td>
                                                    <td className="p-4 text-right font-black text-xs">
                                                        {courses.reduce((acc, c) => acc + beneficiaries.flatMap(b => b.enrollments).filter(e => e.courseId === c.id && e.status === 'Cursando').length, 0)}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeReportTab === 'mensal' && (() => {
                            const filteredMonthlyCourses = courses.filter(c => {
                                if (!filterActiveInMonth) return true;
                                if (!c.startDate || !c.endDate) return false;

                                const [year, month] = reportMonth.split('-').map(Number);
                                const startOfMonth = new Date(year, month - 1, 1);
                                const endOfMonth = new Date(year, month, 0, 23, 59, 59);

                                const courseStart = new Date(c.startDate);
                                const courseEnd = new Date(c.endDate);
                                courseEnd.setHours(23, 59, 59);

                                // Checks if course period overlaps with the month
                                return courseStart <= endOfMonth && courseEnd >= startOfMonth;
                            });

                            return (
                                <div className="space-y-8">
                                    {/* Controls */}
                                    <div className="flex flex-wrap items-center gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                                        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-slate-200">
                                            <Calendar className="w-4 h-4 text-emerald-600" />
                                            <input
                                                type="month"
                                                value={reportMonth}
                                                onChange={(e) => setReportMonth(e.target.value)}
                                                className="text-xs font-bold text-slate-700 outline-none uppercase bg-transparent"
                                            />
                                        </div>
                                        <label className="flex items-center gap-3 cursor-pointer group">
                                            <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${filterActiveInMonth ? 'bg-emerald-500 border-emerald-500' : 'bg-white border-slate-300 group-hover:border-emerald-400'}`}>
                                                {filterActiveInMonth && <CheckSquare className="w-3.5 h-3.5 text-white" />}
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="hidden"
                                                checked={filterActiveInMonth}
                                                onChange={(e) => setFilterActiveInMonth(e.target.checked)}
                                            />
                                            <span className="text-xs font-bold text-slate-600 group-hover:text-emerald-700 transition-colors">Filtrar apenas cursos em andamento no mês</span>
                                        </label>
                                    </div>

                                    <div className="grid grid-cols-1 gap-6">
                                        {filteredMonthlyCourses.length === 0 ? (
                                            <div className="py-12 text-center bg-slate-50 rounded-[2.5rem] border border-dashed border-slate-200">
                                                <p className="text-slate-400 font-bold text-sm">Nenhum curso encontrado no período selecionado.</p>
                                                <p className="text-slate-300 text-xs mt-1">Ajuste os filtros ou selecione outro mês.</p>
                                            </div>
                                        ) : (
                                            filteredMonthlyCourses.map(course => {
                                                const students = beneficiaries.filter(b => b.enrollments.some(e => e.courseId === course.id && e.status !== 'Desistente')); // Assuming we want active/completed, excluding dropouts for demographics? Or all? User said "numero de alunos". I'll include all except dropouts for now to show "Active/Completed" class profile.

                                                const ageGroups = {
                                                    'Crianca (6-11)': students.filter(s => { const { age } = calculateAgeInfo(s.birthDate); return age >= 6 && age <= 11; }).length,
                                                    'Adolescente (12-17)': students.filter(s => { const { age } = calculateAgeInfo(s.birthDate); return age >= 12 && age <= 17; }).length,
                                                    'Jovem Adulto (18-29)': students.filter(s => { const { age } = calculateAgeInfo(s.birthDate); return age >= 18 && age <= 29; }).length,
                                                    'Adulto (30-59)': students.filter(s => { const { age } = calculateAgeInfo(s.birthDate); return age >= 30 && age <= 59; }).length,
                                                    'Idoso (60+)': students.filter(s => { const { age } = calculateAgeInfo(s.birthDate); return age >= 60; }).length,
                                                };

                                                const gender = {
                                                    masc: students.filter(s => s.gender === 'Masculino').length,
                                                    fem: students.filter(s => s.gender === 'Feminino').length
                                                };

                                                return (
                                                    <div key={course.id} className="bg-white rounded-[2rem] border border-emerald-100 p-8 shadow-sm">
                                                        <div className="flex justify-between items-start mb-6 border-b border-emerald-50 pb-4">
                                                            <div>
                                                                <h3 className="text-lg font-black text-emerald-950">{course.name}</h3>
                                                                <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">{course.category}</p>
                                                                <div className="flex flex-wrap gap-3 mt-3">
                                                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-1 rounded-md border border-slate-100">
                                                                        <Calendar className="w-3 h-3 text-emerald-500" />
                                                                        {formatDate(course.startDate)} - {formatDate(course.endDate)}
                                                                    </div>
                                                                    <span className={`px-2 py-1 rounded-md text-[9px] font-black uppercase border ${calculateShift(course.schedule) === 'Manhã' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                                                        calculateShift(course.schedule) === 'Tarde' ? 'bg-orange-50 text-orange-700 border-orange-100' :
                                                                            'bg-indigo-50 text-indigo-700 border-indigo-100'
                                                                        }`}>
                                                                        {calculateShift(course.schedule)}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="text-right">
                                                                <p className="text-3xl font-black text-emerald-900">{students.length}</p>
                                                                <p className="text-[9px] font-black text-emerald-900/40 uppercase tracking-widest">Alunos</p>
                                                            </div>
                                                        </div>

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                            {/* Age Breakdown */}
                                                            <div>
                                                                <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest mb-3">Faixa Etária</p>
                                                                <div className="space-y-2">
                                                                    {Object.entries(ageGroups).map(([label, count]) => (
                                                                        <div key={label} className="flex items-center justify-between text-xs">
                                                                            <span className="font-semibold text-slate-600">{label.split(' (')[0]}</span>
                                                                            <div className="flex items-center gap-2">
                                                                                <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${students.length ? (count / students.length) * 100 : 0}%` }} />
                                                                                </div>
                                                                                <span className="font-black text-emerald-700 w-6 text-right">{count}</span>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>

                                                            {/* Gender Breakdown */}
                                                            <div>
                                                                <p className="text-[10px] font-black text-emerald-800 uppercase tracking-widest mb-3">Gênero</p>
                                                                <div className="flex gap-4">
                                                                    <div className="flex-1 p-4 bg-blue-50 rounded-2xl border border-blue-100 flex items-center justify-between">
                                                                        <span className="text-[10px] font-black text-blue-800 uppercase">Masculino</span>
                                                                        <span className="text-xl font-black text-blue-900">{gender.masc}</span>
                                                                    </div>
                                                                    <div className="flex-1 p-4 bg-pink-50 rounded-2xl border border-pink-100 flex items-center justify-between">
                                                                        <span className="text-[10px] font-black text-pink-800 uppercase">Feminino</span>
                                                                        <span className="text-xl font-black text-pink-900">{gender.fem}</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )
                        })()}

                        {activeReportTab === 'anual' && (() => {
                            const allEnrollments = beneficiaries.flatMap(b => b.enrollments);
                            const activeEnrollments = allEnrollments.filter(e => e.status === 'Cursando');
                            const completedEnrollments = allEnrollments.filter(e => e.status === 'Concluído');
                            const dropoutEnrollments = allEnrollments.filter(e => e.status === 'Desistente');

                            const totalVacancies = courses.reduce((acc, c) => acc + c.vacancies, 0);
                            const occupancyRate = totalVacancies > 0 ? Math.round((activeEnrollments.length / totalVacancies) * 100) : 0;

                            // Usually approval is based on those who finished vs started (excluding dropouts? or including?). 
                            // Let's take 'Concluído' / ('Concluído' + 'Desistente' + 'Cursando'?) -> actually, usually 'Concluído' / ('Concluído' + 'Desistente'). 
                            // If course is still running, they haven't passed or failed yet. 
                            // Let's simply report % of Total Enrollments that are Concluído.
                            const concludedRate = allEnrollments.length > 0 ? Math.round((completedEnrollments.length / allEnrollments.length) * 100) : 0;
                            const dropoutRate = allEnrollments.length > 0 ? Math.round((dropoutEnrollments.length / allEnrollments.length) * 100) : 0;

                            const metrics = [
                                { label: 'Turmas Cronograma', value: courses.filter(c => ['Aguardando inscrições', 'Inscrições abertas'].includes(c.status)).length },
                                { label: 'Turmas Executadas', value: courses.filter(c => ['Em andamento', 'Concluido'].includes(c.status)).length },
                                { label: 'Turmas Suspensas', value: courses.filter(c => c.status === 'Suspenso').length },
                                { label: 'Turmas Certificadas', value: courses.filter(c => c.status === 'Concluido').length },
                                { label: 'Inscrições Totais', value: allEnrollments.length },
                                { label: 'Alunos Participantes', value: activeEnrollments.length },
                                { label: 'Concludentes', value: completedEnrollments.length },
                                { label: 'Evasão / Desistência', value: dropoutEnrollments.length },
                            ];

                            return (
                                <div className="space-y-8">
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                                        {metrics.map(m => (
                                            <div key={m.label} className="bg-white p-6 rounded-[2rem] border border-emerald-100 shadow-sm flex flex-col justify-between">
                                                <p className="text-[10px] font-black text-emerald-900/40 uppercase tracking-widest mb-2">{m.label}</p>
                                                <p className="text-3xl font-black text-emerald-950">{m.value}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="bg-emerald-900 rounded-[2.5rem] p-10 text-white shadow-xl relative overflow-hidden">
                                        <div className="absolute top-0 right-0 p-40 bg-emerald-500/20 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
                                        <h3 className="text-xl font-black mb-8 relative z-10">Indicadores de Performance</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 relative z-10">
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-end"><span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">Ocupação</span><span className="text-3xl font-black">{occupancyRate}%</span></div>
                                                <div className="w-full bg-emerald-800/50 rounded-full h-2 overflow-hidden"><div className="h-full bg-emerald-400 rounded-full" style={{ width: `${occupancyRate}%` }} /></div>
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-end"><span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">Conclusão</span><span className="text-3xl font-black">{concludedRate}%</span></div>
                                                <div className="w-full bg-emerald-800/50 rounded-full h-2 overflow-hidden"><div className="h-full bg-emerald-400 rounded-full" style={{ width: `${concludedRate}%` }} /></div>
                                            </div>
                                            <div className="space-y-2">
                                                <div className="flex justify-between items-end"><span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">Evasão</span><span className="text-3xl font-black">{dropoutRate}%</span></div>
                                                <div className="w-full bg-emerald-800/50 rounded-full h-2 overflow-hidden"><div className="h-full bg-red-400 rounded-full" style={{ width: `${dropoutRate}%` }} /></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}


                    </div>
                );
            default: return null;
        }
    };

    return (
        <div className="flex min-h-screen bg-white transition-all duration-300">
            <div className="print:hidden">
                <Sidebar currentView={currentView} onNavigate={setCurrentView} isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen(!isSidebarOpen)} />
            </div>
            <main className="flex-1 p-16 overflow-y-auto bg-emerald-50/5 print:p-0 print:bg-white inset-0 print:overflow-visible">
                <header className="mb-8 flex justify-between items-center bg-white p-6 rounded-3xl border border-emerald-100 shadow-sm print:hidden">
                    <div>
                        <p className="text-[10px] font-black text-emerald-900 uppercase tracking-[0.2em] mb-1">
                            {new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }).format(currentTime)}
                        </p>
                        <p className="text-2xl font-black text-emerald-950 tracking-tighter">
                            {new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(currentTime)}
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black text-emerald-900 uppercase tracking-[0.2em] mb-1">Horário de Brasília</p>
                        <p className="text-3xl font-black text-emerald-600 tracking-tighter tabular-nums">
                            {new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'America/Sao_Paulo' }).format(currentTime)}
                        </p>
                    </div>
                </header>

                <div className={`max-w-7xl mx-auto ${currentView === 'schedule' ? '' : 'print:hidden'}`}>{renderContent()}</div>
            </main>
            {/* Dashboard Detail Modal */}
            {isDashboardModalOpen && dashboardModalData && (
                <div className="fixed inset-0 bg-emerald-950/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200 print:hidden">
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col animate-in zoom-in-95 duration-200">
                        <div className="p-8 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-2xl font-black text-emerald-950">{dashboardModalData.title}</h3>
                                <p className="text-sm font-medium text-emerald-600/60 mt-1">
                                    Listagem detalhada dos itens
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {dashboardModalData.printList && (
                                    <button
                                        onClick={() => window.print()}
                                        className="flex items-center gap-2 px-4 py-2 bg-emerald-100 text-emerald-700 rounded-xl hover:bg-emerald-200 transition-all text-xs font-black uppercase tracking-wider"
                                    >
                                        <Printer className="w-4 h-4" /> Imprimir
                                    </button>
                                )}
                                <button
                                    onClick={() => setIsDashboardModalOpen(false)}
                                    className="p-3 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-2xl transition-all"
                                >
                                    <X className="w-6 h-6" />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto">
                            {dashboardModalData.items.length > 0 ? (
                                <div className="space-y-3">
                                    {dashboardModalData.items.map((item, idx) => (
                                        <div
                                            key={`${item.id}-${idx}`}
                                            onClick={() => {
                                                if (item.clickAction === 'OPEN_STUDENT_LIST' && item.courseId) {
                                                    const course = courses.find(c => c.id === item.courseId);
                                                    if (course) {
                                                        setSelectedCourseForStudents(course);
                                                        setIsStudentListModalOpen(true);
                                                    }
                                                } else if (dashboardModalData.type === 'beneficiary') {
                                                    // Toggle expansion instead of opening new modal
                                                    setExpandedBeneficiaryId(prev => prev === item.id ? null : item.id);
                                                }
                                            }}
                                            className={`flex flex-col p-4 rounded-xl bg-slate-50 border border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/30 transition-all group ${item.clickAction || dashboardModalData.type === 'beneficiary' ? 'cursor-pointer' : ''}`}
                                        >
                                            <div className="flex items-center justify-between w-full">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${dashboardModalData.type === 'course' ? 'bg-blue-100 text-blue-600' : 'bg-violet-100 text-violet-600'}`}>
                                                        {dashboardModalData.type === 'course' ? <BookOpen className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-slate-800">{item.mainText}</h4>
                                                        <p className="text-xs font-semibold text-slate-500 mt-0.5">{item.subText}</p>
                                                    </div>
                                                </div>
                                                {item.status && (
                                                    <span className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-500 group-hover:border-emerald-200 group-hover:text-emerald-700">
                                                        {item.status}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Expanded Details View */}
                                            {expandedBeneficiaryId === item.id && dashboardModalData.type === 'beneficiary' && (
                                                <div className="mt-4 pt-4 border-t border-slate-200 w-full animate-in slide-in-from-top-2 duration-200 cursor-default" onClick={(e) => e.stopPropagation()}>
                                                    {(() => {
                                                        const b = beneficiaries.find(x => x.id === item.id);
                                                        if (!b) return null;
                                                        return (
                                                            <div className="space-y-4">
                                                                <div className="flex gap-4 text-xs">
                                                                    <div className="bg-white p-3 rounded-lg border border-slate-100 flex-1">
                                                                        <span className="block text-[10px] uppercase text-slate-400 font-bold mb-1">Idade</span>
                                                                        <span className="font-black text-slate-700">{calculateAgeInfo(b.birthDate).age} Anos</span>
                                                                    </div>
                                                                    <div className="bg-white p-3 rounded-lg border border-slate-100 flex-1">
                                                                        <span className="block text-[10px] uppercase text-slate-400 font-bold mb-1">Pontuação Total</span>
                                                                        <span className="font-black text-emerald-600 text-lg">{calculateBeneficiaryScore(b)}</span>
                                                                    </div>
                                                                    <div className="bg-white p-3 rounded-lg border border-slate-100 flex-1">
                                                                        <span className="block text-[10px] uppercase text-slate-400 font-bold mb-1">Filhos</span>
                                                                        <span className="font-black text-slate-700">{b.childrenCount || 0}</span>
                                                                    </div>
                                                                </div>

                                                                <div className="bg-white p-4 rounded-lg border border-slate-100">
                                                                    <span className="block text-[10px] uppercase text-slate-400 font-bold mb-2">Resumo de Critérios</span>
                                                                    <div className="grid grid-cols-2 gap-y-1 gap-x-4 text-[10px]">
                                                                        <div className="flex justify-between"><span>Ceará Sem Fome:</span> <span className="font-bold">{b.benefits?.cearaSemFome ? 'Sim (+200)' : 'Não'}</span></div>
                                                                        <div className="flex justify-between"><span>Mais Infância:</span> <span className="font-bold">{b.benefits?.maisInfancia ? 'Sim (+200)' : 'Não'}</span></div>
                                                                        <div className="flex justify-between"><span>PCD:</span> <span className="font-bold">{b.pcd ? 'Sim (+40)' : 'Não'}</span></div>
                                                                        <div className="flex justify-between"><span>1º Curso:</span> <span className="font-bold">{b.firstCourse ? 'Sim (+30)' : 'Não'}</span></div>
                                                                        <div className="flex justify-between"><span>Escolaridade:</span> <span className="font-bold">{b.education}</span></div>
                                                                    </div>
                                                                </div>

                                                                <div className="flex justify-end">
                                                                    <button
                                                                        onClick={() => {
                                                                            setIsDashboardModalOpen(false);
                                                                            setCurrentView('beneficiarios');
                                                                            openEditBeneficiary(b);
                                                                        }}
                                                                        className="text-[10px] font-black uppercase text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1"
                                                                    >
                                                                        Ver Cadastro Completo <ChevronRight className="w-3 h-3" />
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-12 text-slate-400">
                                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Search className="w-8 h-8 opacity-50" />
                                    </div>
                                    <p className="font-medium">Nenhum item encontrado nesta categoria.</p>
                                </div>
                            )}
                        </div>

                        <div className="p-6 border-t border-gray-100 bg-gray-50/50 rounded-b-[2rem] flex justify-end">
                            <button
                                onClick={() => setIsDashboardModalOpen(false)}
                                className="px-6 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-slate-600 font-bold rounded-xl transition-all text-sm"
                            >
                                Fechar
                            </button>
                        </div>
                    </div>
                </div>
            )
            }
            {/* Printable Section - Only visible when printing and modal is open */}
            {
                isDashboardModalOpen && dashboardModalData?.printList && (
                    <div className="hidden print:block fixed inset-0 bg-white z-[100] p-8">
                        <div className="mb-8 text-center border-b border-gray-200 pb-6">
                            <h1 className="text-2xl font-black uppercase tracking-wider mb-2">{dashboardModalData.title}</h1>
                            <p className="text-gray-500 text-sm">Relatório de Alunos e Ranking</p>
                        </div>
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-black">
                                    <th className="py-2 font-black uppercase">Ranking</th>
                                    <th className="py-2 font-black uppercase">Nome</th>
                                    <th className="py-2 font-black uppercase">CPF</th>
                                    <th className="py-2 font-black uppercase">Nascimento</th>
                                    <th className="py-2 font-black uppercase">Contato</th>
                                    <th className="py-2 font-black uppercase">Benefícios</th>
                                    <th className="py-2 font-black uppercase text-right">Pontuação</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dashboardModalData.printList.map((s, i) => (
                                    <tr key={s.id} className="border-b border-gray-100">
                                        <td className="py-2 font-bold text-gray-500">#{i + 1}</td>
                                        <td className="py-2 font-bold uppercase">{s.name}</td>
                                        <td className="py-2 font-medium">{s.cpf}</td>
                                        <td className="py-2">{s.birthDate ? formatDate(s.birthDate) : '-'}</td>
                                        <td className="py-2">{s.contact}</td>
                                        <td className="py-2 text-[10px] text-gray-500 uppercase">
                                            {[
                                                s.benefits?.bolsaFamilia && 'Bolsa Família',
                                                s.benefits?.cartaoMaisInfancia && 'Cartão Mais Infância',
                                                s.benefits?.cearaSemFome && 'Ceará Sem Fome'
                                            ].filter(Boolean).join(', ') || '-'}
                                        </td>
                                        <td className="py-2 font-black text-right">{s.score}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className="mt-8 pt-4 border-t border-gray-200 text-[10px] text-gray-400 flex justify-between">
                            <span>Gerado em {new Date().toLocaleDateString('pt-BR')}</span>
                            <span>Complexo Social Mais Infância João XXIII</span>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default App;
