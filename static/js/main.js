// 전역 변수
let allData = [];
let filteredData = [];
let currentEditId = null;

// DOM 요소들
const elements = {
    formModal: document.getElementById('formModal'),
    confirmModal: document.getElementById('confirmModal'),
    dataForm: document.getElementById('dataForm'),
    formTitle: document.getElementById('formTitle'),
    dataTableBody: document.getElementById('dataTableBody'),
    dataCount: document.getElementById('dataCount'),
    searchInput: document.getElementById('searchInput'),
    loading: document.getElementById('loading'),
    notification: document.getElementById('notification'),
    notificationMessage: document.getElementById('notificationMessage'),
    confirmMessage: document.getElementById('confirmMessage')
};

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    loadData();
});

// 이벤트 리스너 초기화
function initializeEventListeners() {
    // 모달 관련
    document.getElementById('addBtn').addEventListener('click', openAddModal);
    document.querySelector('.close').addEventListener('click', closeModal);
    document.getElementById('cancelBtn').addEventListener('click', closeModal);
    
    // 폼 제출
    elements.dataForm.addEventListener('submit', handleFormSubmit);
    
    // 검색
    elements.searchInput.addEventListener('input', handleSearch);
    document.getElementById('searchBtn').addEventListener('click', handleSearch);
    
    // 엑셀 다운로드
    document.getElementById('exportBtn').addEventListener('click', exportToExcel);
    
    // 비밀번호 보기/숨기기
    document.getElementById('togglePassword').addEventListener('click', togglePasswordVisibility);
    
    // 확인 모달
    document.getElementById('confirmYes').addEventListener('click', handleConfirmYes);
    document.getElementById('confirmNo').addEventListener('click', closeConfirmModal);
    
    // 알림 닫기
    document.getElementById('notificationClose').addEventListener('click', closeNotification);
    
    // 모달 외부 클릭시 닫기
    window.addEventListener('click', function(event) {
        if (event.target === elements.formModal) {
            closeModal();
        }
        if (event.target === elements.confirmModal) {
            closeConfirmModal();
        }
    });
    
    // ESC 키로 모달 닫기
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            closeModal();
            closeConfirmModal();
        }
    });
}

// 데이터 로드
async function loadData() {
    try {
        showLoading(true);
        const response = await fetch('/api/data');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        allData = await response.json();
        filteredData = [...allData];
        updateTable();
        updateDataCount();
        showNotification('데이터를 성공적으로 불러왔습니다.', 'success');
        
    } catch (error) {
        console.error('데이터 로드 오류:', error);
        showNotification('데이터를 불러오는데 실패했습니다: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// 테이블 업데이트
function updateTable() {
    const tbody = elements.dataTableBody;
    tbody.innerHTML = '';
    
    if (filteredData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" style="text-align: center; padding: 40px; color: #718096;">
                    ${allData.length === 0 ? '등록된 데이터가 없습니다.' : '검색 결과가 없습니다.'}
                </td>
            </tr>
        `;
        return;
    }
    
    filteredData.forEach((item, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(item.siteApp_name || '')}</strong></td>
            <td>
                <a href="${escapeHtml(item.addr || '')}" target="_blank" style="color: #4299e1; text-decoration: none;">
                    ${escapeHtml(item.addr || '')}
                </a>
            </td>
            <td>${escapeHtml(item.user_id || '')}</td>
            <td>
                <span class="password-field" style="font-family: monospace;">
                    ${'•'.repeat((item.password || '').length)}
                </span>
            </td>
            <td>${escapeHtml(item.etc || '')}</td>
            <td>${formatDate(item.created_at)}</td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-primary btn-sm" onclick="openEditModal('${item._id}')">
                        ✏️ 수정
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="confirmDelete('${item._id}', '${escapeHtml(item.siteApp_name || '')}')">
                        🗑️ 삭제
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="copyToClipboard('${escapeHtml(item.password || '')}', 'password')">
                        📋 PW복사
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// 데이터 개수 업데이트
function updateDataCount() {
    elements.dataCount.textContent = allData.length;
}

// 새 항목 추가 모달 열기
function openAddModal() {
    currentEditId = null;
    elements.formTitle.textContent = '새 항목 추가';
    elements.dataForm.reset();
    elements.formModal.style.display = 'block';
    document.getElementById('siteApp_name').focus();
}

// 수정 모달 열기
function openEditModal(id) {
    const item = allData.find(data => data._id === id);
    if (!item) {
        showNotification('데이터를 찾을 수 없습니다.', 'error');
        return;
    }
    
    currentEditId = id;
    elements.formTitle.textContent = '항목 수정';
    
    // 폼에 데이터 채우기
    document.getElementById('siteApp_name').value = item.siteApp_name || '';
    document.getElementById('addr').value = item.addr || '';
    document.getElementById('user_id').value = item.user_id || '';
    document.getElementById('password').value = item.password || '';
    document.getElementById('etc').value = item.etc || '';
    
    elements.formModal.style.display = 'block';
    document.getElementById('siteApp_name').focus();
}

// 모달 닫기
function closeModal() {
    elements.formModal.style.display = 'none';
    elements.dataForm.reset();
    currentEditId = null;
}

// 폼 제출 처리
async function handleFormSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData(elements.dataForm);
    const data = {
        siteApp_name: formData.get('siteApp_name'),
        addr: formData.get('addr'),
        user_id: formData.get('user_id'),
        password: formData.get('password'),
        etc: formData.get('etc')
    };
    
    // 유효성 검사
    if (!data.siteApp_name.trim()) {
        showNotification('사이트/앱 이름을 입력해주세요.', 'error');
        document.getElementById('siteApp_name').focus();
        return;
    }
    
    if (!data.addr.trim()) {
        showNotification('주소를 입력해주세요.', 'error');
        document.getElementById('addr').focus();
        return;
    }
    
    if (!data.user_id.trim()) {
        showNotification('ID를 입력해주세요.', 'error');
        document.getElementById('user_id').focus();
        return;
    }
    
    if (!data.password.trim()) {
        showNotification('비밀번호를 입력해주세요.', 'error');
        document.getElementById('password').focus();
        return;
    }
    
    try {
        showLoading(true);
        
        let response;
        if (currentEditId) {
            // 수정
            response = await fetch(`/api/data/${currentEditId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });
        } else {
            // 추가
            response = await fetch('/api/data', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });
        }
        
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || '처리 중 오류가 발생했습니다.');
        }
        
        showNotification(
            currentEditId ? '성공적으로 수정되었습니다.' : '성공적으로 추가되었습니다.',
            'success'
        );
        
        closeModal();
        await loadData();
        
    } catch (error) {
        console.error('폼 제출 오류:', error);
        showNotification('처리 중 오류가 발생했습니다: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// 삭제 확인
function confirmDelete(id, name) {
    currentEditId = id;
    elements.confirmMessage.textContent = `'${name}' 항목을 정말 삭제하시겠습니까?`;
    elements.confirmModal.style.display = 'block';
}

// 삭제 확인 처리
async function handleConfirmYes() {
    if (!currentEditId) return;
    
    try {
        showLoading(true);
        
        const response = await fetch(`/api/data/${currentEditId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (!response.ok) {
            throw new Error(result.error || '삭제 중 오류가 발생했습니다.');
        }
        
        showNotification('성공적으로 삭제되었습니다.', 'success');
        closeConfirmModal();
        await loadData();
        
    } catch (error) {
        console.error('삭제 오류:', error);
        showNotification('삭제 중 오류가 발생했습니다: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// 확인 모달 닫기
function closeConfirmModal() {
    elements.confirmModal.style.display = 'none';
    currentEditId = null;
}

// 검색 처리
function handleSearch() {
    const searchTerm = elements.searchInput.value.toLowerCase().trim();
    
    if (!searchTerm) {
        filteredData = [...allData];
    } else {
        filteredData = allData.filter(item => {
            return Object.values(item).some(value => {
                if (value && typeof value === 'string') {
                    return value.toLowerCase().includes(searchTerm);
                }
                return false;
            });
        });
    }
    
    updateTable();
}

// 엑셀 다운로드
async function exportToExcel() {
    if (allData.length === 0) {
        showNotification('다운로드할 데이터가 없습니다.', 'warning');
        return;
    }
    
    try {
        showLoading(true);
        
        const response = await fetch('/api/export/excel');
        
        if (!response.ok) {
            throw new Error('엑셀 파일 생성 중 오류가 발생했습니다.');
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        a.download = `사이트정보_${new Date().toISOString().slice(0,10)}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        showNotification('엑셀 파일이 다운로드되었습니다.', 'success');
        
    } catch (error) {
        console.error('엑셀 다운로드 오류:', error);
        showNotification('엑셀 다운로드 중 오류가 발생했습니다: ' + error.message, 'error');
    } finally {
        showLoading(false);
    }
}

// 비밀번호 보기/숨기기
function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const toggleButton = document.getElementById('togglePassword');
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        toggleButton.textContent = '🙈';
    } else {
        passwordInput.type = 'password';
        toggleButton.textContent = '👁️';
    }
}

// 클립보드에 복사
async function copyToClipboard(text, type = 'text') {
    try {
        await navigator.clipboard.writeText(text);
        showNotification(
            type === 'password' ? '비밀번호가 클립보드에 복사되었습니다.' : '텍스트가 클립보드에 복사되었습니다.',
            'success'
        );
    } catch (error) {
        console.error('클립보드 복사 오류:', error);
        // 클립보드 API가 지원되지 않는 경우 fallback
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showNotification('텍스트가 복사되었습니다.', 'success');
    }
}

// 로딩 표시/숨김
function showLoading(show) {
    elements.loading.style.display = show ? 'block' : 'none';
}

// 알림 표시
function showNotification(message, type = 'success') {
    elements.notificationMessage.textContent = message;
    elements.notification.className = `notification ${type}`;
    elements.notification.style.display = 'flex';
    
    // 3초 후 자동 숨김
    setTimeout(() => {
        closeNotification();
    }, 3000);
}

// 알림 닫기
function closeNotification() {
    elements.notification.style.display = 'none';
}

// HTML 이스케이프 (XSS 방지)
function escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return '';
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// 날짜 포맷팅
function formatDate(dateString) {
    if (!dateString) return '-';
    
    try {
        const date = new Date(dateString);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        
        return `${year}-${month}-${day} ${hours}:${minutes}`;
    } catch (error) {
        console.error('날짜 포맷팅 오류:', error);
        return '-';
    }
}

// 유틸리티 함수들
const utils = {
    // 디바운스 함수 (검색 최적화용)
    debounce: function(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },
    
    // 로컬 스토리지 관련 (검색어 저장 등)
    storage: {
        get: function(key) {
            try {
                return localStorage.getItem(key);
            } catch (error) {
                console.warn('로컬 스토리지 읽기 실패:', error);
                return null;
            }
        },
        
        set: function(key, value) {
            try {
                localStorage.setItem(key, value);
            } catch (error) {
                console.warn('로컬 스토리지 저장 실패:', error);
            }
        }
    }
};

// 검색 디바운스 적용
const debouncedSearch = utils.debounce(handleSearch, 300);
elements.searchInput.addEventListener('input', debouncedSearch);

// 페이지 언로드 시 검색어 저장
window.addEventListener('beforeunload', function() {
    if (elements.searchInput.value) {
        utils.storage.set('lastSearchTerm', elements.searchInput.value);
    }
});

// 페이지 로드 시 검색어 복원
window.addEventListener('load', function() {
    const lastSearchTerm = utils.storage.get('lastSearchTerm');
    if (lastSearchTerm) {
        elements.searchInput.value = lastSearchTerm;
        handleSearch();
    }
});

// 키보드 단축키
document.addEventListener('keydown', function(event) {
    // Ctrl + N: 새 항목 추가
    if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
        event.preventDefault();
        openAddModal();
    }
    
    // Ctrl + F: 검색 포커스
    if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
        event.preventDefault();
        elements.searchInput.focus();
        elements.searchInput.select();
    }
    
    // Ctrl + E: 엑셀 다운로드
    if ((event.ctrlKey || event.metaKey) && event.key === 'e') {
        event.preventDefault();
        exportToExcel();
    }
});

// 에러 핸들링
window.addEventListener('error', function(event) {
    console.error('전역 에러:', event.error);
    showNotification('예기치 않은 오류가 발생했습니다.', 'error');
});

// 네트워크 상태 확인
window.addEventListener('online', function() {
    showNotification('인터넷 연결이 복구되었습니다.', 'success');
});

window.addEventListener('offline', function() {
    showNotification('인터넷 연결이 끊어졌습니다.', 'warning');
});

// 개발자용 디버그 정보 (콘솔)
if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    console.log('🚀 사이트 정보 관리 시스템이 개발 모드로 실행중입니다.');
    console.log('📋 단축키:');
    console.log('  Ctrl + N: 새 항목 추가');
    console.log('  Ctrl + F: 검색');
    console.log('  Ctrl + E: 엑셀 다운로드');
    console.log('  ESC: 모달 닫기');
}