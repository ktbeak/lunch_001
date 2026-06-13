// ==========================================================================
// NICE Open API Configuration
// ==========================================================================
const NEIS_API_KEY = 'b337fff3f7a344579f45e8a21409f58f';
const BASE_URL = 'https://open.neis.go.kr/hub';

// 한국 표준 알레르기 유발 성분 1~19번 정보
const ALLERGY_MAP = {
  1: '난류', 2: '우유', 3: '메밀', 4: '땅콩', 5: '대두',
  6: '밀', 7: '고등어', 8: '게', 9: '새우', 10: '돼지고기',
  11: '복숭아', 12: '토마토', 13: '아황산류', 14: '호두',
  15: '닭고기', 16: '쇠고기', 17: '오징어', 18: '조개류', 19: '잣'
};

const ALLERGY_LIST = Object.entries(ALLERGY_MAP).map(([id, name]) => ({
  id: parseInt(id),
  name: name
}));

// ==========================================================================
// App State Management
// ==========================================================================
let state = {
  selectedSchool: null, // { code: '', officeCode: '', name: '', region: '' }
  currentDate: new Date(), // Date object
  allergies: [] // Array of allergy IDs (numbers)
};

// ==========================================================================
// Document Elements
// ==========================================================================
const elements = {
  schoolSearchForm: document.getElementById('school-search-form'),
  schoolNameInput: document.getElementById('school-name-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  searchResults: document.getElementById('search-results'),
  searchResultsList: document.getElementById('search-results-list'),
  headerSchoolStatus: document.getElementById('header-school-status'),
  
  mealDisplaySection: document.getElementById('meal-display-section'),
  emptySchoolPlaceholder: document.getElementById('empty-school-placeholder'),
  dateTextDisplay: document.getElementById('date-text-display'),
  mealDatePicker: document.getElementById('meal-date-picker'),
  
  allergyBadge: document.getElementById('allergy-badge'),
  allergySelectionGrid: document.getElementById('allergy-selection-grid'),
  allergyWarningAlert: document.getElementById('allergy-warning-alert'),
  allergyWarningText: document.getElementById('allergy-warning-text'),
  
  mealsContainer: document.getElementById('meals-container'),
  mealLoading: document.getElementById('meal-loading'),
  mealEmpty: document.getElementById('meal-empty'),
  mealEmptyMessage: document.getElementById('meal-empty-message'),
  
  breakfastCard: document.getElementById('meal-breakfast'),
  breakfastCalories: document.getElementById('breakfast-calories'),
  breakfastMenuList: document.getElementById('breakfast-menu-list'),
  
  lunchCard: document.getElementById('meal-lunch'),
  lunchCalories: document.getElementById('lunch-calories'),
  lunchMenuList: document.getElementById('lunch-menu-list'),
  
  dinnerCard: document.getElementById('meal-dinner'),
  dinnerCalories: document.getElementById('dinner-calories'),
  dinnerMenuList: document.getElementById('dinner-menu-list')
};

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  loadStateFromLocalStorage();
  initAllergyGrid();
  updateAllergyBadge();
  
  // Input clear button toggle
  elements.schoolNameInput.addEventListener('input', (e) => {
    elements.clearSearchBtn.style.display = e.target.value ? 'flex' : 'none';
  });

  // Close search results dropdown when clicking outside
  document.addEventListener('click', (e) => {
    if (!elements.schoolSearchForm.contains(e.target) && !elements.searchResults.contains(e.target)) {
      elements.searchResults.style.display = 'none';
    }
  });

  // Initial UI Render based on state
  if (state.selectedSchool) {
    updateSchoolHeaderUI();
    showMealSection();
    fetchMealData();
  } else {
    showSchoolPlaceholder();
  }

  // Set default value for Date Picker to today
  elements.mealDatePicker.value = formatDateToYYYY_MM_DD(state.currentDate);
  updateDateDisplay();
});

// Load state from local storage
function loadStateFromLocalStorage() {
  const savedSchool = localStorage.getItem('school_info');
  if (savedSchool) {
    state.selectedSchool = JSON.parse(savedSchool);
  }
  
  const savedAllergies = localStorage.getItem('allergy_info');
  if (savedAllergies) {
    state.allergies = JSON.parse(savedAllergies);
  }
}

// Save state to local storage
function saveStateToLocalStorage() {
  if (state.selectedSchool) {
    localStorage.setItem('school_info', JSON.stringify(state.selectedSchool));
  } else {
    localStorage.removeItem('school_info');
  }
  localStorage.setItem('allergy_info', JSON.stringify(state.allergies));
}

// ==========================================================================
// Tabs Navigation
// ==========================================================================
function switchTab(tabName) {
  // Hide all contents and remove active class from buttons
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  
  // Show target tab content and activate button
  document.getElementById(`${tabName}-tab`).classList.add('active');
  document.getElementById(`btn-${tabName}-tab`).classList.add('active');
  
  // If moving back to meal tab, refresh meal display in case allergies changed
  if (tabName === 'meal' && state.selectedSchool) {
    fetchMealData();
  }
}

// ==========================================================================
// School Search & Selection
// ==========================================================================
function clearSearchInput() {
  elements.schoolNameInput.value = '';
  elements.clearSearchBtn.style.display = 'none';
  elements.searchResults.style.display = 'none';
  elements.schoolNameInput.focus();
}

async function searchSchool(event) {
  event.preventDefault();
  const schoolName = elements.schoolNameInput.value.trim();
  if (!schoolName) return;

  // Show searching status in results dropdown
  elements.searchResults.style.display = 'block';
  elements.searchResultsList.innerHTML = `<li style="text-align:center; color:var(--text-muted); cursor:default;">검색 중...</li>`;

  try {
    const response = await fetch(`${BASE_URL}/schoolInfo?KEY=${NEIS_API_KEY}&Type=json&pIndex=1&pSize=20&SCHUL_NM=${encodeURIComponent(schoolName)}`);
    const data = await response.json();
    
    if (data.schoolInfo && data.schoolInfo[1] && data.schoolInfo[1].row) {
      renderSearchResults(data.schoolInfo[1].row);
    } else {
      elements.searchResultsList.innerHTML = `<li style="text-align:center; color:var(--text-muted); cursor:default;">검색 결과가 없습니다.</li>`;
    }
  } catch (error) {
    console.error('School search error:', error);
    elements.searchResultsList.innerHTML = `<li style="text-align:center; color:var(--danger); cursor:default;">학교 검색에 실패했습니다.</li>`;
  }
}

function renderSearchResults(schools) {
  elements.searchResultsList.innerHTML = '';
  schools.forEach(school => {
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="school-result-name">${school.SCHUL_NM}</span>
      <span class="school-result-meta">${school.ATPT_OFCDC_SC_NM} | ${school.ORG_RDNMA || '주소 정보 없음'}</span>
    `;
    li.addEventListener('click', () => {
      selectSchool({
        code: school.SD_SCHUL_CODE,
        officeCode: school.ATPT_OFCDC_SC_CODE,
        name: school.SCHUL_NM,
        region: school.ATPT_OFCDC_SC_NM
      });
    });
    elements.searchResultsList.appendChild(li);
  });
}

function selectSchool(school) {
  state.selectedSchool = school;
  saveStateToLocalStorage();
  
  // UI update
  updateSchoolHeaderUI();
  clearSearchInput();
  showMealSection();
  fetchMealData();
}

function updateSchoolHeaderUI() {
  if (state.selectedSchool) {
    elements.headerSchoolStatus.innerHTML = `
      <span class="status-badge school-selected">
        <i data-lucide="graduation-cap" style="width: 14px; height: 14px;"></i>
        <span>${state.selectedSchool.name}</span>
      </span>
    `;
  } else {
    elements.headerSchoolStatus.innerHTML = `
      <span class="status-badge pulse">학교를 선택해 주세요</span>
    `;
  }
  lucide.createIcons();
}

function showMealSection() {
  elements.mealDisplaySection.style.display = 'block';
  elements.emptySchoolPlaceholder.style.display = 'none';
}

function showSchoolPlaceholder() {
  elements.mealDisplaySection.style.display = 'none';
  elements.emptySchoolPlaceholder.style.display = 'flex';
}

// ==========================================================================
// Date Picker & Navigation
// ==========================================================================
function updateDateDisplay() {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const year = state.currentDate.getFullYear();
  const month = String(state.currentDate.getMonth() + 1).padStart(2, '0');
  const date = String(state.currentDate.getDate()).padStart(2, '0');
  const day = days[state.currentDate.getDay()];
  
  elements.dateTextDisplay.textContent = `${year}년 ${month}월 ${date}일 (${day})`;
}

function changeDate(daysOffset) {
  state.currentDate.setDate(state.currentDate.getDate() + daysOffset);
  elements.mealDatePicker.value = formatDateToYYYY_MM_DD(state.currentDate);
  updateDateDisplay();
  if (state.selectedSchool) {
    fetchMealData();
  }
}

function onDatePickerChange(dateString) {
  if (!dateString) return;
  state.currentDate = new Date(dateString);
  updateDateDisplay();
  if (state.selectedSchool) {
    fetchMealData();
  }
}

function goToToday() {
  state.currentDate = new Date();
  elements.mealDatePicker.value = formatDateToYYYY_MM_DD(state.currentDate);
  updateDateDisplay();
  if (state.selectedSchool) {
    fetchMealData();
  }
}

function formatDateToYYYYMMDD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatDateToYYYY_MM_DD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ==========================================================================
// Allergy Selection UI & Logic
// ==========================================================================
function initAllergyGrid() {
  elements.allergySelectionGrid.innerHTML = '';
  ALLERGY_LIST.forEach(allergy => {
    const isChecked = state.allergies.includes(allergy.id);
    const card = document.createElement('div');
    card.className = `allergy-toggle-card ${isChecked ? 'checked' : ''}`;
    card.dataset.id = allergy.id;
    
    card.innerHTML = `
      <div class="allergy-card-content">
        <span class="allergy-num">${String(allergy.id).padStart(2, '0')}</span>
        <span class="allergy-name">${allergy.name}</span>
      </div>
      <div class="allergy-checkbox-visual">
        <i data-lucide="check"></i>
      </div>
    `;
    
    card.addEventListener('click', () => toggleAllergy(allergy.id, card));
    elements.allergySelectionGrid.appendChild(card);
  });
  lucide.createIcons();
}

function toggleAllergy(allergyId, cardElement) {
  const index = state.allergies.indexOf(allergyId);
  if (index > -1) {
    state.allergies.splice(index, 1);
    cardElement.classList.remove('checked');
  } else {
    state.allergies.push(allergyId);
    cardElement.classList.add('checked');
  }
  saveStateToLocalStorage();
  updateAllergyBadge();
}

function toggleAllAllergies(selectTrue) {
  if (selectTrue) {
    state.allergies = ALLERGY_LIST.map(a => a.id);
  } else {
    state.allergies = [];
  }
  saveStateToLocalStorage();
  updateAllergyBadge();
  
  // Re-render check state on cards
  document.querySelectorAll('.allergy-toggle-card').forEach(card => {
    const id = parseInt(card.dataset.id);
    if (selectTrue) {
      card.classList.add('checked');
    } else {
      card.classList.remove('checked');
    }
  });
}

function updateAllergyBadge() {
  const count = state.allergies.length;
  if (count > 0) {
    elements.allergyBadge.style.display = 'flex';
    elements.allergyBadge.textContent = count;
  } else {
    elements.allergyBadge.style.display = 'none';
  }
}

// ==========================================================================
// Meal Data Fetching & Rendering
// ==========================================================================
async function fetchMealData() {
  if (!state.selectedSchool) return;

  const ymd = formatDateToYYYYMMDD(state.currentDate);
  const officeCode = state.selectedSchool.officeCode;
  const schoolCode = state.selectedSchool.code;

  // Reset UI States
  elements.mealLoading.style.display = 'flex';
  elements.mealEmpty.style.display = 'none';
  elements.allergyWarningAlert.style.display = 'none';
  elements.breakfastCard.style.display = 'none';
  elements.lunchCard.style.display = 'none';
  elements.dinnerCard.style.display = 'none';

  try {
    const response = await fetch(`${BASE_URL}/mealServiceDietInfo?KEY=${NEIS_API_KEY}&Type=json&ATPT_OFCDC_SC_CODE=${officeCode}&SD_SCHUL_CODE=${schoolCode}&MLSV_YMD=${ymd}`);
    const data = await response.json();
    
    elements.mealLoading.style.display = 'none';
    
    if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
      renderMealCards(data.mealServiceDietInfo[1].row);
    } else {
      // Check message from API (e.g. INFO-200)
      let msg = "해당 날짜에 등록된 급식 정보가 없습니다.";
      if (data.RESULT && data.RESULT.MESSAGE) {
        msg = data.RESULT.MESSAGE;
      }
      elements.mealEmptyMessage.textContent = msg;
      elements.mealEmpty.style.display = 'flex';
    }
  } catch (error) {
    console.error('Meal fetch error:', error);
    elements.mealLoading.style.display = 'none';
    elements.mealEmptyMessage.textContent = "급식 정보를 불러오는 도중 오류가 발생했습니다.";
    elements.mealEmpty.style.display = 'flex';
  }
}

function renderMealCards(mealRows) {
  let hasAnyAllergyWarning = false;
  let triggeredAllergiesList = new Set();
  
  // Reset lists
  elements.breakfastMenuList.innerHTML = '';
  elements.lunchMenuList.innerHTML = '';
  elements.dinnerMenuList.innerHTML = '';

  mealRows.forEach(row => {
    const mealCode = row.MMEAL_SC_CODE; // 1: 조식, 2: 중식, 3: 석식
    const menuHtml = row.DDISH_NM;
    const calories = row.CAL_INFO || '정보 없음';
    
    // Split menus by <br/> tag
    const rawMenus = menuHtml.split(/<br\s*\/?>/i);
    const parsedMenus = rawMenus.map(menuStr => parseMenuItem(menuStr.trim()));

    // Target elements setup
    let targetCard, targetList, targetCalories;
    if (mealCode === '1') {
      targetCard = elements.breakfastCard;
      targetList = elements.breakfastMenuList;
      targetCalories = elements.breakfastCalories;
    } else if (mealCode === '2') {
      targetCard = elements.lunchCard;
      targetList = elements.lunchMenuList;
      targetCalories = elements.lunchCalories;
    } else if (mealCode === '3') {
      targetCard = elements.dinnerCard;
      targetList = elements.dinnerMenuList;
      targetCalories = elements.dinnerCalories;
    }

    if (targetCard) {
      targetCalories.textContent = calories;
      targetList.innerHTML = '';
      
      parsedMenus.forEach(item => {
        if (!item.name) return;

        const li = document.createElement('li');
        li.className = 'meal-menu-item';
        
        // Check matching allergies
        const matched = item.allergyCodes.filter(code => state.allergies.includes(code));
        const hasWarning = matched.length > 0;
        
        if (hasWarning) {
          li.classList.add('allergy-danger');
          hasAnyAllergyWarning = true;
          matched.forEach(code => triggeredAllergiesList.add(ALLERGY_MAP[code]));
        }

        // Generate badge details
        let badgeHtml = '';
        if (item.allergyCodes.length > 0) {
          const matchedNames = matched.map(code => ALLERGY_MAP[code]);
          if (hasWarning) {
            badgeHtml = `<span class="menu-allergy-info warning">${matchedNames.join(', ')} 포함!</span>`;
          } else {
            // No user allergies, just print all allergy numbers
            badgeHtml = `<span class="menu-allergy-info">${item.allergyCodes.join('.')}</span>`;
          }
        }

        li.innerHTML = `
          <div class="menu-name-wrapper">
            <span class="allergy-indicator-dot"></span>
            <span class="menu-name">${item.name}</span>
          </div>
          ${badgeHtml}
        `;
        targetList.appendChild(li);
      });
      
      targetCard.style.display = 'block';
    }
  });

  // Display Allergy Danger Header Alert if any allergy matches
  if (hasAnyAllergyWarning) {
    elements.allergyWarningAlert.style.display = 'flex';
    elements.allergyWarningText.innerHTML = `오늘 식단에 설정하신 알러지 유발 성분(<strong>${Array.from(triggeredAllergiesList).join(', ')}</strong>)이 들어있습니다. 식사 시 주의하세요!`;
  } else {
    elements.allergyWarningAlert.style.display = 'none';
  }
}

/**
 * Parsed Menu Item Details
 * Input: "쇠고기미역국 (5.6.16.)" 또는 "보리밥"
 * Output: { name: "쇠고기미역국", allergyCodes: [5, 6, 16] }
 */
function parseMenuItem(menuString) {
  // Regex to match string and allergy codes inside bracket at the end (e.g. "(1.2.3.10.)")
  const allergyRegex = /(.+?)\s*\(([\d\.]+)\)$/;
  const match = menuString.match(allergyRegex);
  
  if (match) {
    const name = match[1].trim();
    const codes = match[2]
      .split('.')
      .filter(codeStr => codeStr.trim() !== '')
      .map(codeStr => parseInt(codeStr));
      
    return { name, allergyCodes: codes };
  }
  
  return { name: menuString, allergyCodes: [] };
}
