// Текущее состояние приложения
const appState = {
    mode: 'view-zones',
    filters: {
        permitted: true,
        routes: true,
        camps: false,
        viewpoints: true
    },
    level: 'easy',
    permittedZoneColors: {
        active: '#51B454',
        inactive: '#A4EAA6'
    }
};

// Данные о картинках для разных состояний
const imageData = {
    'view-zones': {
        title: 'Просмотр зон национального парка',
        description: 'Отображение функциональных зон парка с учетом выбранных фильтров.'
    },
    'build-route': {
        title: 'Построение маршрута',
        description: 'Инструмент для создания и визуализации туристических маршрутов.'
    },
    'info-points': {
        title: 'Информация о точках интереса',
        description: 'Подробная информация о достопримечательностях, стоянках и смотровых площадках.'
    }
};

// Карта соответствия состояний и SVG файлов
const svgFileMap = {
    // Просмотр зон
    'view-zones-easy': 'images/view-zones-easy.svg',
    'view-zones-medium': 'images/view-zones-medium.svg',
    'view-zones-hard': 'images/view-zones-hard.svg',
    
    // Построение маршрута - ОСНОВНАЯ карта
    'build-route-easy': 'images/build-route-easy.svg',
    'build-route-medium': 'images/build-route-medium.svg',
    'build-route-hard': 'images/build-route-hard.svg',
    
    // Альтернативная карта маршрута при включенном фильтре
    'set-a-route-easy': 'images/set-a-route-easy.svg',
    'set-a-route-medium': 'images/set-a-route-medium.svg',
    'set-a-route-hard': 'images/set-a-route-hard.svg',
    
    // Информация о точках
    'info-points-easy': 'images/info-points-easy.svg',
    'info-points-medium': 'images/info-points-medium.svg',
    'info-points-hard': 'images/info-points-hard.svg',
    
    // Стоянки (парковки)
    'parking-lots': 'images/parking-lots.svg'
};

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM загружен, инициализируем приложение...');
    
    // Навигация
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', function() {
            menuItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            
            appState.mode = this.id;
            console.log('Выбран режим:', appState.mode);
            
            updateDisplay();
        });
    });

    // Фильтры
    const filterItems = document.querySelectorAll('.filter-item');
    filterItems.forEach(item => {
        item.addEventListener('click', function() {
            const checkbox = this.querySelector('.checkbox');
            const filterKey = this.getAttribute('data-filter');
            
            checkbox.classList.toggle('checked');
            appState.filters[filterKey] = !appState.filters[filterKey];
            
            console.log('Фильтр', filterKey, '=', appState.filters[filterKey]);
            
            updateDisplay();
            
            if (filterKey === 'permitted') {
                recolorPermittedZones();
            }
        });
    });

    // Уровни маршрута
    const levelItems = document.querySelectorAll('.level-item');
    levelItems.forEach(item => {
        item.addEventListener('click', function() {
            levelItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            
            appState.level = this.getAttribute('data-level');
            
            document.body.className = '';
            document.body.classList.add(`${appState.level}-mode`);
            
            updateDisplay();
        });
    });

    // Кнопка сохранения
    const saveButton = document.querySelector('.save-btn');
    if (saveButton) {
        saveButton.addEventListener('click', function() {
            const originalText = this.innerHTML;
            const originalColor = this.style.backgroundColor;
            
            this.innerHTML = '<i class="fas fa-check save-icon"></i> Настройки сохранены';
            this.style.backgroundColor = '#2ecc71';
            
            localStorage.setItem('parkAppState', JSON.stringify(appState));
            
            setTimeout(() => {
                this.innerHTML = originalText;
                this.style.backgroundColor = originalColor;
            }, 2000);
        });
    }

    // Загружаем сохраненное состояние
    const savedState = localStorage.getItem('parkAppState');
    if (savedState) {
        try {
            Object.assign(appState, JSON.parse(savedState));
            console.log('Состояние загружено из localStorage');
            
            restoreUIState();
        } catch (e) {
            console.error('Ошибка при загрузке состояния:', e);
        }
    }
    
    // Инициализируем контейнер для карты
    initMapContainer();
    updateDisplay();
});

// Инициализация контейнера для карты
function initMapContainer() {
    const imageDisplay = document.getElementById('imageDisplay');
    
    // Создаем контейнер для всех слоев
    const container = document.createElement('div');
    container.className = 'map-container';
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.overflow = 'hidden';
    container.style.display = 'flex';
    container.style.justifyContent = 'center';
    container.style.alignItems = 'center';
    
    imageDisplay.innerHTML = '';
    imageDisplay.appendChild(container);
}

// Обновление отображения на основе текущего состояния
function updateDisplay() {
    console.log('=== Обновление отображения ===');
    console.log('Режим:', appState.mode, 'Уровень:', appState.level);
    console.log('Фильтр "routes":', appState.filters.routes);
    
    // Обновляем заголовок и описание
    const currentModeData = imageData[appState.mode];
    document.getElementById('currentImageTitle').textContent = currentModeData.title;
    document.getElementById('currentImageDescription').textContent = currentModeData.description;
    
    updateSelectionText();
    loadMainMap();
    
    // Обработка фильтра camps
    if (appState.filters.camps) {
        loadParkingLotsLayer();
    } else {
        hideParkingLotsLayer();
    }
}

// Обновление текста с текущим выбором
function updateSelectionText() {
    const modeText = {
        'view-zones': 'Просмотр зон',
        'build-route': 'Построить маршрут',
        'info-points': 'Информация о точках'
    };
    
    const levelText = {
        'easy': 'легкий',
        'medium': 'средний',
        'hard': 'сложный'
    };
    
    const activeFilters = [];
    if (appState.filters.permitted) activeFilters.push('разрешенные зоны');
    if (appState.filters.routes) activeFilters.push('построить маршрут');
    if (appState.filters.camps) activeFilters.push('стоянки');
    if (appState.filters.viewpoints) activeFilters.push('смотровые точки');
    
    const selectionText = `Текущий выбор: <strong>${modeText[appState.mode]}</strong>, <strong>${levelText[appState.level]}</strong> уровень, 
        фильтры: <strong>${activeFilters.join(', ')}</strong>`;
    
    document.getElementById('currentSelection').innerHTML = selectionText;
}

// Загрузка основной карты
function loadMainMap() {
    const imageDisplay = document.getElementById('imageDisplay');
    const mapContainer = imageDisplay.querySelector('.map-container');
    
    // Показываем спиннер
    if (!mapContainer.querySelector('#loadingSpinner')) {
        const spinner = document.createElement('div');
        spinner.id = 'loadingSpinner';
        spinner.className = 'image-placeholder';
        spinner.innerHTML = `
            <i class="fas fa-spinner fa-spin" style="font-size: 48px; margin-bottom: 20px;"></i>
            <h3>Загрузка карты...</h3>
            <p>Пожалуйста, подождите</p>
        `;
        spinner.style.position = 'absolute';
        spinner.style.top = '0';
        spinner.style.left = '0';
        spinner.style.width = '100%';
        spinner.style.height = '100%';
        spinner.style.zIndex = '100';
        spinner.style.backgroundColor = 'rgba(255, 255, 255, 0.9)';
        spinner.style.display = 'flex';
        spinner.style.flexDirection = 'column';
        spinner.style.justifyContent = 'center';
        spinner.style.alignItems = 'center';
        
        mapContainer.appendChild(spinner);
    }
    
    // ОПРЕДЕЛЯЕМ КАКОЙ ФАЙЛ ЗАГРУЖАТЬ:
    let svgPath;
    
    if (appState.mode === 'build-route') {
        // Мы в режиме "Показать маршрут"
        if (appState.filters.routes) {
            // Фильтр "Построить маршрут" ВКЛЮЧЕН → показываем set-a-route
            svgPath = `images/set-a-route-${appState.level}.svg`;
            console.log('Загрузка: Режим "Показать маршрут" + фильтр "Построить маршрут" =', svgPath);
        } else {
            // Фильтр "Построить маршрут" ВЫКЛЮЧЕН → показываем build-route
            svgPath = `images/build-route-${appState.level}.svg`;
            console.log('Загрузка: Режим "Показать маршрут" (фильтр выключен) =', svgPath);
        }
    } else {
        // Другие режимы
        const svgKey = `${appState.mode}-${appState.level}`;
        svgPath = svgFileMap[svgKey];
        console.log('Загрузка: Стандартный режим =', svgPath);
    }
    
    // Загружаем файл
    if (svgPath) {
        // Добавляем timestamp для предотвращения кэширования
        const timestamp = new Date().getTime();
        const url = `${svgPath}?t=${timestamp}`;
        
        fetch(url)
            .then(response => {
                console.log('Статус ответа:', response.status, svgPath);
                if (!response.ok) {
                    // Пробуем загрузить без префикса images/
                    const altPath = svgPath.replace('images/', '');
                    console.log('Пробуем альтернативный путь:', altPath);
                    return fetch(`${altPath}?t=${timestamp}`);
                }
                return response;
            })
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Файл не найден: ${svgPath}`);
                }
                return response.text();
            })
            .then(svgText => {
                console.log('SVG успешно загружен');
                
                // Удаляем старый слой основной карты
                const oldMap = mapContainer.querySelector('#mainMapLayer');
                if (oldMap) {
                    oldMap.remove();
                }
                
                // Создаем новый слой для основной карты
                const mapLayer = document.createElement('div');
                mapLayer.id = 'mainMapLayer';
                mapLayer.style.position = 'absolute';
                mapLayer.style.top = '0';
                mapLayer.style.left = '0';
                mapLayer.style.width = '100%';
                mapLayer.style.height = '100%';
                mapLayer.style.zIndex = '1';
                mapLayer.style.display = 'flex';
                mapLayer.style.justifyContent = 'center';
                mapLayer.style.alignItems = 'center';
                
                // Добавляем SVG в слой
                const svgWrapper = document.createElement('div');
                svgWrapper.className = 'svg-wrapper';
                svgWrapper.style.display = 'flex';
                svgWrapper.style.justifyContent = 'center';
                svgWrapper.style.alignItems = 'center';
                svgWrapper.style.width = '100%';
                svgWrapper.style.height = '100%';
                svgWrapper.style.maxWidth = '100%';
                svgWrapper.style.maxHeight = '100%';
                svgWrapper.innerHTML = svgText;
                
                // Центрируем SVG внутри wrapper
                const svgElement = svgWrapper.querySelector('svg');
                if (svgElement) {
                    svgElement.style.display = 'block';
                    svgElement.style.maxWidth = '100%';
                    svgElement.style.maxHeight = '100%';
                    svgElement.style.width = 'auto';
                    svgElement.style.height = 'auto';
                    svgElement.style.margin = 'auto';
                }
                
                mapLayer.appendChild(svgWrapper);
                
                // Добавляем слой в контейнер
                mapContainer.appendChild(mapLayer);
                
                // Удаляем спиннер
                const spinner = mapContainer.querySelector('#loadingSpinner');
                if (spinner) {
                    spinner.remove();
                }
                
                // Применяем фильтры и стили
                setTimeout(() => {
                    applyFiltersToSVG();
                    recolorPermittedZones();
                }, 100);
            })
            .catch(error => {
                console.error('Ошибка загрузки SVG:', error.message);
                
                // Удаляем спиннер
                const spinner = mapContainer.querySelector('#loadingSpinner');
                if (spinner) {
                    spinner.remove();
                }
                
                // Пробуем загрузить стандартную карту как запасной вариант
                if (appState.mode === 'build-route' && appState.filters.routes) {
                    console.log('Пробуем загрузить стандартную карту маршрута...');
                    const fallbackPath = `images/build-route-${appState.level}.svg`;
                    fetch(fallbackPath)
                        .then(r => r.ok ? r.text() : Promise.reject())
                        .then(text => {
                            const oldMap = mapContainer.querySelector('#mainMapLayer');
                            if (oldMap) {
                                oldMap.remove();
                            }
                            
                            const mapLayer = document.createElement('div');
                            mapLayer.id = 'mainMapLayer';
                            mapLayer.style.position = 'absolute';
                            mapLayer.style.top = '0';
                            mapLayer.style.left = '0';
                            mapLayer.style.width = '100%';
                            mapLayer.style.height = '100%';
                            mapLayer.style.zIndex = '1';
                            mapLayer.style.display = 'flex';
                            mapLayer.style.justifyContent = 'center';
                            mapLayer.style.alignItems = 'center';
                            
                            const svgWrapper = document.createElement('div');
                            svgWrapper.className = 'svg-wrapper';
                            svgWrapper.style.display = 'flex';
                            svgWrapper.style.justifyContent = 'center';
                            svgWrapper.style.alignItems = 'center';
                            svgWrapper.style.width = '100%';
                            svgWrapper.style.height = '100%';
                            svgWrapper.style.maxWidth = '100%';
                            svgWrapper.style.maxHeight = '100%';
                            svgWrapper.innerHTML = text;
                            
                            const svgElement = svgWrapper.querySelector('svg');
                            if (svgElement) {
                                svgElement.style.display = 'block';
                                svgElement.style.maxWidth = '100%';
                                svgElement.style.maxHeight = '100%';
                                svgElement.style.width = 'auto';
                                svgElement.style.height = 'auto';
                                svgElement.style.margin = 'auto';
                            }
                            
                            mapLayer.appendChild(svgWrapper);
                            mapContainer.appendChild(mapLayer);
                            
                            setTimeout(() => {
                                applyFiltersToSVG();
                                recolorPermittedZones();
                            }, 100);
                        })
                        .catch(() => showDefaultImage());
                } else {
                    showDefaultImage();
                }
            });
    } else {
        console.error('Путь к SVG не определен');
        showDefaultImage();
    }
}

// Функция для перекраски разрешенных зон
function recolorPermittedZones() {
    const mapLayer = document.querySelector('#mainMapLayer');
    if (!mapLayer) return;
    
    const svgWrapper = mapLayer.querySelector('.svg-wrapper');
    if (!svgWrapper) return;
    
    const svgElement = svgWrapper.querySelector('svg');
    if (!svgElement) return;
    
    const permittedZoneSelectors = [
        '.permitted-zone',
        '.zone-permitted',
        '[data-zone-type="permitted"]',
        '[fill="#A4EAA6"]',
        '[fill="#51B454"]'
    ];
    
    let permittedElements = [];
    
    permittedZoneSelectors.forEach(selector => {
        const elements = svgElement.querySelectorAll(selector);
        elements.forEach(el => permittedElements.push(el));
    });
    
    if (permittedElements.length === 0) {
        const allElements = svgElement.querySelectorAll('*');
        allElements.forEach(el => {
            const fillColor = el.getAttribute('fill');
            const styleFill = el.style.fill;
            
            if (fillColor === '#A4EAA6' || fillColor === '#51B454' || 
                styleFill === '#A4EAA6' || styleFill === '#51B454') {
                permittedElements.push(el);
            }
        });
    }
    
    const newColor = appState.filters.permitted ? 
        appState.permittedZoneColors.active : 
        appState.permittedZoneColors.inactive;
    
    permittedElements.forEach(element => {
        element.setAttribute('fill', newColor);
        element.style.fill = newColor;
        
        const strokeColor = element.getAttribute('stroke');
        const styleStroke = element.style.stroke;
        
        if (strokeColor === '#A4EAA6' || strokeColor === '#51B454' ||
            styleStroke === '#A4EAA6' || styleStroke === '#51B454') {
            element.setAttribute('stroke', newColor);
            element.style.stroke = newColor;
        }
    });
    
    if (!appState.filters.permitted && permittedElements.length > 0) {
        permittedElements.forEach(el => el.style.opacity = '0.3');
    } else {
        permittedElements.forEach(el => el.style.opacity = '1');
    }
}

// Функция для применения фильтров к загруженному SVG
function applyFiltersToSVG() {
    const mapLayer = document.querySelector('#mainMapLayer');
    if (!mapLayer) return;
    
    const svgWrapper = mapLayer.querySelector('.svg-wrapper');
    if (!svgWrapper) return;
    
    const svgElement = svgWrapper.querySelector('svg');
    if (!svgElement) return;
    
    // ВАЖНО: Фильтр "routes" теперь управляет отображением маршрутов на карте
    if (!appState.filters.routes) {
        const routeElements = svgElement.querySelectorAll('.route-path, .route, .path, [data-type="route"], .route-line');
        routeElements.forEach(el => {
            el.style.opacity = '0.3';
            el.style.pointerEvents = 'none';
        });
        console.log('Фильтр "routes" выключен - маршруты скрыты');
    }
    
    if (!appState.filters.permitted) {
        const permittedElements = svgElement.querySelectorAll('.permitted-zone, .zone-permitted, [data-zone-type="permitted"]');
        permittedElements.forEach(el => {
            el.style.opacity = '0.3';
            el.style.pointerEvents = 'none';
        });
    }
    
    if (!appState.filters.viewpoints) {
        const viewpointElements = svgElement.querySelectorAll('.viewpoint, .lookout, .observation, [data-type="viewpoint"]');
        viewpointElements.forEach(el => {
            el.style.opacity = '0.3';
            el.style.pointerEvents = 'none';
        });
    }
}

// Показать изображение по умолчанию при ошибке
function showDefaultImage() {
    const imageDisplay = document.getElementById('imageDisplay');
    const mapContainer = imageDisplay.querySelector('.map-container');
    
    const modeNames = {
        'view-zones': 'Просмотр зон',
        'build-route': 'Построение маршрута',
        'info-points': 'Информация о точках'
    };
    
    const errorLayer = document.createElement('div');
    errorLayer.id = 'errorLayer';
    errorLayer.className = 'image-placeholder';
    errorLayer.innerHTML = `
        <i class="fas fa-exclamation-triangle" style="font-size: 64px; color: #f39c12; margin-bottom: 20px;"></i>
        <h3>SVG файл не найден</h3>
        <p><strong>Режим:</strong> ${modeNames[appState.mode]}</p>
        <p><strong>Уровень:</strong> ${appState.level}</p>
        <p><strong>Фильтр "Построить маршрут":</strong> ${appState.filters.routes ? 'ВКЛ' : 'ВЫКЛ'}</p>
        <p>Ожидаемый файл: ${appState.mode === 'build-route' && appState.filters.routes 
            ? `images/set-a-route-${appState.level}.svg` 
            : `images/${appState.mode}-${appState.level}.svg`}</p>
    `;
    errorLayer.style.position = 'absolute';
    errorLayer.style.top = '0';
    errorLayer.style.left = '0';
    errorLayer.style.width = '100%';
    errorLayer.style.height = '100%';
    errorLayer.style.zIndex = '1000';
    errorLayer.style.backgroundColor = 'rgba(255, 255, 255, 0.95)';
    errorLayer.style.display = 'flex';
    errorLayer.style.flexDirection = 'column';
    errorLayer.style.justifyContent = 'center';
    errorLayer.style.alignItems = 'center';
    
    // Удаляем старую ошибку, если есть
    const oldError = mapContainer.querySelector('#errorLayer');
    if (oldError) {
        oldError.remove();
    }
    
    mapContainer.appendChild(errorLayer);
}

// Восстановление состояния UI из сохраненных данных
function restoreUIState() {
    // Восстанавливаем активный режим
    document.querySelectorAll('.menu-item').forEach(item => {
        if (item.id === appState.mode) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    // Восстанавливаем фильтры
    document.querySelectorAll('.filter-item').forEach(item => {
        const filterKey = item.getAttribute('data-filter');
        const checkbox = item.querySelector('.checkbox');
        
        if (appState.filters[filterKey]) {
            checkbox.classList.add('checked');
        } else {
            checkbox.classList.remove('checked');
        }
    });
    
    // Восстанавливаем уровень
    document.querySelectorAll('.level-item').forEach(item => {
        if (item.getAttribute('data-level') === appState.level) {
            item.classList.add('active');
            document.body.className = '';
            document.body.classList.add(`${appState.level}-mode`);
        } else {
            item.classList.remove('active');
        }
    });
}

// Функция для загрузки слоя со стоянками
function loadParkingLotsLayer() {
    const imageDisplay = document.getElementById('imageDisplay');
    const mapContainer = imageDisplay.querySelector('.map-container');
    
    if (!mapContainer) {
        console.error('Контейнер карты не найден');
        return;
    }
    
    // Проверяем, есть ли уже слой со стоянками
    if (document.querySelector('#parkingLotsLayer')) {
        console.log('Слой со стоянками уже загружен');
        showParkingLotsLayer();
        return;
    }
    
    const svgPath = svgFileMap['parking-lots'];
    const timestamp = new Date().getTime();
    const url = `${svgPath}?t=${timestamp}`;
    
    console.log('Загрузка слоя со стоянками:', url);
    
    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Файл со стоянками не найден: ${svgPath}`);
            }
            return response.text();
        })
        .then(svgText => {
            // Создаем контейнер для слоя со стоянками
            const parkingLayer = document.createElement('div');
            parkingLayer.id = 'parkingLotsLayer';
            parkingLayer.style.position = 'absolute';
            parkingLayer.style.top = '0';
            parkingLayer.style.left = '0';
            parkingLayer.style.width = '100%';
            parkingLayer.style.height = '100%';
            parkingLayer.style.pointerEvents = 'none'; // Чтобы не мешать взаимодействию с основной картой
            parkingLayer.style.zIndex = '5'; // Выше основной карты, но ниже UI элементов
            parkingLayer.style.display = 'flex';
            parkingLayer.style.justifyContent = 'center';
            parkingLayer.style.alignItems = 'center';
            
            // Добавляем SVG в слой
            const svgWrapper = document.createElement('div');
            svgWrapper.className = 'svg-wrapper parking-wrapper';
            svgWrapper.style.display = 'flex';
            svgWrapper.style.justifyContent = 'center';
            svgWrapper.style.alignItems = 'center';
            svgWrapper.style.width = '100%';
            svgWrapper.style.height = '100%';
            svgWrapper.style.maxWidth = '100%';
            svgWrapper.style.maxHeight = '100%';
            svgWrapper.innerHTML = svgText;
            
            // Центрируем SVG внутри wrapper
            const svgElement = svgWrapper.querySelector('svg');
            if (svgElement) {
                svgElement.style.display = 'block';
                svgElement.style.maxWidth = '100%';
                svgElement.style.maxHeight = '100%';
                svgElement.style.width = 'auto';
                svgElement.style.height = 'auto';
                svgElement.style.margin = 'auto';
            }
            
            parkingLayer.appendChild(svgWrapper);
                
            // Добавляем слой в контейнер карты
            mapContainer.appendChild(parkingLayer);
            
            console.log('Слой со стоянками успешно загружен и добавлен');
            applyCampsFilterStyles();
        })
        .catch(error => {
            console.error('Ошибка загрузки слоя со стоянками:', error);
        });
}

// Функция для удаления слоя со стоянками
function removeParkingLotsLayer() {
    const parkingLayer = document.querySelector('#parkingLotsLayer');
    if (parkingLayer) {
        parkingLayer.remove();
        console.log('Слой со стоянками удален');
    }
}

// Функция для показа/скрытия слоя со стоянками
function showParkingLotsLayer() {
    const parkingLayer = document.querySelector('#parkingLotsLayer');
    if (parkingLayer) {
        parkingLayer.style.display = 'flex';
        applyCampsFilterStyles();
    }
}

function hideParkingLotsLayer() {
    const parkingLayer = document.querySelector('#parkingLotsLayer');
    if (parkingLayer) {
        parkingLayer.style.display = 'none';
    }
}

// Функция для применения стилей к элементам стоянок
function applyCampsFilterStyles() {
    const parkingLayer = document.querySelector('#parkingLotsLayer');
    if (!parkingLayer) return;
    
    const svgWrapper = parkingLayer.querySelector('.svg-wrapper');
    if (!svgWrapper) return;
    
    const svgElement = svgWrapper.querySelector('svg');
    if (!svgElement) return;
    
    // Применяем стили к элементам стоянок
    const campElements = svgElement.querySelectorAll('.camp-site, .camp, .campsite, [data-type="camp"], .parking, .parking-lot');
    
    campElements.forEach(el => {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        
        // Добавляем анимацию для выделения стоянок
        if (appState.filters.camps) {
            el.style.animation = 'pulse 2s infinite';
        } else {
            el.style.animation = 'none';
        }
    });
    
    console.log(`Применены стили к ${campElements.length} элементам стоянок`);
}