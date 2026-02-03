// Optimized Pokédex Application with All 9 Generations
(() => {
    'use strict';

    // Configuration
    const CONFIG = {
        API_URL: 'https://pokeapi.co/api/v2',
        BATCH_SIZE: 60,
        INITIAL_LOAD: 60,
        CACHE_KEY: 'pokedex_cache_v2',
        CACHE_DURATION: 24 * 60 * 60 * 1000,
        MAX_POKEMON: 1025
    };

    // Generation ranges with Pokémon counts
    const GENERATIONS = Object.freeze([
        { id: 1, name: 'Kanto', start: 1, end: 151, count: 151, region: 'Japón' },
        { id: 2, name: 'Johto', start: 152, end: 251, count: 100, region: 'Japón' },
        { id: 3, name: 'Hoenn', start: 252, end: 386, count: 135, region: 'Japón' },
        { id: 4, name: 'Sinnoh', start: 387, end: 493, count: 107, region: 'Japón' },
        { id: 5, name: 'Unova', start: 494, end: 649, count: 156, region: 'EE.UU.' },
        { id: 6, name: 'Kalos', start: 650, end: 721, count: 72, region: 'Francia' },
        { id: 7, name: 'Alola', start: 722, end: 809, count: 88, region: 'EE.UU.' },
        { id: 8, name: 'Galar', start: 810, end: 898, count: 89, region: 'Reino Unido' },
        { id: 9, name: 'Paldea', start: 899, end: 1025, count: 127, region: 'España' }
    ]);

    // Type colors with improved contrast
    const TYPE_COLORS = Object.freeze({
        normal: '#9CA3AF', fire: '#EF4444', water: '#3B82F6',
        electric: '#EAB308', grass: '#22C55E', ice: '#06B6D4',
        fighting: '#DC2626', poison: '#A855F7', ground: '#D97706',
        flying: '#8B5CF6', psychic: '#EC4899', bug: '#84CC16',
        rock: '#78716C', ghost: '#6B21A8', dragon: '#7C3AED',
        dark: '#374151', steel: '#9CA3AF', fairy: '#F472B6'
    });

    // Stat colors
    const STAT_COLORS = Object.freeze({
        hp: '#EF4444', attack: '#F97316', defense: '#EAB308',
        'special-attack': '#3B82F6', 'special-defense': '#22C55E', speed: '#EC4899'
    });

    // State management
    const state = {
        allPokemon: [],
        displayedPokemon: [],
        loadedCount: 0,
        isLoading: false,
        currentSearch: '',
        currentType: '',
        currentGeneration: 1,
        cacheByGen: {}
    };

    // DOM Elements (cached for performance)
    const elements = {
        container: document.getElementById('pokemon-container'),
        searchInput: document.getElementById('search-input'),
        typeFilter: document.getElementById('type-filter'),
        generationFilter: document.getElementById('generation-filter'),
        loading: document.getElementById('loading'),
        modal: document.getElementById('modal'),
        pokemonDetail: document.getElementById('pokemon-detail'),
        closeBtn: document.querySelector('.close-btn')
    };

    // Cache utilities with generation support
    const cache = {
        get: (genId) => {
            try {
                const key = `${CONFIG.CACHE_KEY}_gen${genId}`;
                const cached = localStorage.getItem(key);
                if (!cached) return null;
                const data = JSON.parse(cached);
                return Date.now() - data.timestamp < CONFIG.CACHE_DURATION ? data.pokemon : null;
            } catch {
                return null;
            }
        },
        set: (pokemon, genId) => {
            try {
                const key = `${CONFIG.CACHE_KEY}_gen${genId}`;
                localStorage.setItem(key, JSON.stringify({
                    timestamp: Date.now(),
                    pokemon
                }));
            } catch (e) {
                console.warn('Cache unavailable:', e);
            }
        }
    };

    // Get current generation info
    function getCurrentGeneration() {
        return GENERATIONS[state.currentGeneration - 1];
    }

    // Optimized API fetch with batch processing
    async function fetchPokemonBatch(start, end) {
        const promises = [];
        for (let i = start; i <= end && i <= CONFIG.MAX_POKEMON; i++) {
            promises.push(
                fetch(`${CONFIG.API_URL}/pokemon/${i}`)
                    .then(res => res.ok ? res.json() : Promise.reject(res.status))
                    .catch(() => null)
            );
        }
        return Promise.all(promises);
    }

    // Load generation data
    async function loadGeneration(genId) {
        const gen = GENERATIONS[genId - 1];
        if (!gen) return;

        state.currentGeneration = genId;
        state.isLoading = true;
        elements.loading.style.display = 'block';
        elements.container.innerHTML = '';

        // Update header with generation info
        const header = document.querySelector('.header p');
        if (header) {
            header.textContent = `${gen.name} (${gen.region}) - ${gen.count} Pokémon`;
        }

        // Check cache first
        const cached = cache.get(genId);
        if (cached && cached.length >= gen.count) {
            state.allPokemon = cached;
            state.loadedCount = cached.length;
            state.displayedPokemon = cached;
            renderPokemon();
            elements.loading.style.display = 'none';
            state.isLoading = false;
            return;
        }

        try {
            const newPokemon = [];
            const batchSize = CONFIG.BATCH_SIZE;

            for (let i = gen.start; i <= gen.end; i += batchSize) {
                const end = Math.min(i + batchSize - 1, gen.end);
                const batch = await fetchPokemonBatch(i, end);
                const validBatch = batch.filter(p => p !== null);
                newPokemon.push(...validBatch);
            }

            state.allPokemon = newPokemon;
            state.loadedCount = newPokemon.length;
            state.displayedPokemon = newPokemon;
            cache.set(newPokemon, genId);
            renderPokemon();

        } catch (error) {
            console.error('Error loading Pokémon:', error);
            elements.loading.innerHTML = '<p class="error-message">Error al cargar. <button onclick="location.reload()">Reintentar</button></p>';
        } finally {
            state.isLoading = false;
            elements.loading.style.display = 'none';
        }
    }

    // Main initialization
    async function init() {
        await loadGeneration(1);
        setupEventListeners();
    }

    // Setup event listeners
    function setupEventListeners() {
        const debouncedFilter = debounce(filterPokemon, 300);
        elements.searchInput.addEventListener('input', debouncedFilter);
        elements.typeFilter.addEventListener('change', filterPokemon);
        elements.generationFilter.addEventListener('change', (e) => {
            loadGeneration(parseInt(e.target.value));
        });

        elements.closeBtn.addEventListener('click', closeModal);
        elements.modal.addEventListener('click', (e) => {
            if (e.target === elements.modal) closeModal();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeModal();
        });
    }

    // Render optimized function
    function renderPokemon() {
        const fragment = document.createDocumentFragment();
        elements.container.innerHTML = '';

        if (state.displayedPokemon.length === 0) {
            elements.container.innerHTML = '<p class="no-results">No se encontraron Pokémon</p>';
            return;
        }

        state.displayedPokemon.forEach(pokemon => {
            const card = createPokemonCard(pokemon);
            fragment.appendChild(card);
        });

        elements.container.appendChild(fragment);
    }

    // Create optimized card
    function createPokemonCard(pokemon) {
        const card = document.createElement('div');
        card.className = 'pokemon-card';
        card.dataset.id = pokemon.id;
        card.tabIndex = 0;

        const mainType = pokemon.types[0].type.name;
        const color = TYPE_COLORS[mainType] || '#6B7280';

        card.style.setProperty('--type-color', color);

        const imageUrl = pokemon.sprites.other?.['official-artwork']?.front_default
            || pokemon.sprites.front_default;

        card.innerHTML = `
            <div class="card-inner">
                <span class="pokemon-id">#${String(pokemon.id).padStart(3, '0')}</span>
                <img class="pokemon-image" src="${imageUrl}" alt="${pokemon.name}" 
                     loading="lazy" decoding="async" width="120" height="120">
                <h3 class="pokemon-name">${pokemon.name}</h3>
                <div class="pokemon-types">${pokemon.types.map(t =>
                    `<span class="type-badge type-${t.type.name}">${t.type.name}</span>`
                ).join('')}</div>
            </div>
        `;

        card.addEventListener('click', () => showPokemonDetail(pokemon));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                showPokemonDetail(pokemon);
            }
        });

        return card;
    }

    // Show detail with full info fetch
    async function showPokemonDetail(pokemon) {
        const imageUrl = pokemon.sprites.other?.['official-artwork']?.front_default
            || pokemon.sprites.front_default;
        const mainType = pokemon.types[0].type.name;
        
        // Fetch species data synchronously for immediate display
        let speciesData = null;
        try {
            const res = await fetch(`${CONFIG.API_URL}/pokemon-species/${pokemon.id}`);
            if (res.ok) speciesData = await res.json();
        } catch (e) {
            console.warn('Could not fetch species data');
        }

        elements.pokemonDetail.innerHTML = generateDetailHTML(pokemon, imageUrl, mainType, speciesData);

        // Fetch description separately
        if (speciesData) {
            updateDetailWithSpeciesData(speciesData, pokemon.id);
        }

        elements.modal.style.display = 'block';
        elements.modal.classList.add('active');
        document.body.classList.add('modal-open');
    }

    // Generate detail HTML - Maximum Information
    function generateDetailHTML(pokemon, imageUrl, mainType, speciesData = null) {
        const height = (pokemon.height / 10).toFixed(2);
        const weight = (pokemon.weight / 10).toFixed(1);
        const gen = getCurrentGeneration();
        
        const totalStats = pokemon.stats.reduce((sum, s) => sum + s.base_stat, 0);
        const normalAbilities = pokemon.abilities.filter(a => !a.is_hidden).map(a => a.ability.name.replace(/-/g, ' '));
        const hiddenAbility = pokemon.abilities.find(a => a.is_hidden);
        const movesCount = pokemon.moves.length;

        // Get gender ratio from species data
        const genderRate = speciesData?.gender_rate ?? -1;
        let genderInfo = 'Desconocido';
        if (genderRate >= 0) {
            const femalePercent = (genderRate / 8) * 100;
            const malePercent = 100 - femalePercent;
            genderInfo = `M: ${malePercent}% / H: ${femalePercent}%`;
        } else if (genderRate === -1) {
            genderInfo = 'Sin género';
        }

        // Get egg cycles and steps
        const hatchSteps = speciesData?.hatch_counter ? speciesData.hatch_counter * 255 : 'N/A';
        const eggGroups = speciesData?.egg_groups?.map(g => g.name).join(', ') || 'N/A';
        const habitat = speciesData?.habitat?.name || 'N/A';
        const captureRate = speciesData?.capture_rate || 'N/A';
        const baseHappiness = speciesData?.base_happiness || 'N/A';
        const growthRate = speciesData?.growth_rate?.name || 'N/A';
        const formsCount = pokemon.forms.length;

        // Get sprites gallery
        const sprites = [];
        if (pokemon.sprites.front_default) sprites.push({ name: 'Frente', url: pokemon.sprites.front_default });
        if (pokemon.sprites.back_default) sprites.push({ name: 'Espalda', url: pokemon.sprites.back_default });
        if (pokemon.sprites.front_shiny) sprites.push({ name: 'Shiny', url: pokemon.sprites.front_shiny });
        if (pokemon.sprites.back_shiny) sprites.push({ name: 'Shiny Espalda', url: pokemon.sprites.back_shiny });
        if (pokemon.sprites.front_female) sprites.push({ name: 'Hembra', url: pokemon.sprites.front_female });
        if (pokemon.sprites.other?.['official-artwork']?.front_default) sprites.push({ name: 'Official', url: pokemon.sprites.other['official-artwork'].front_default });

        return `
            <div class="detail-header">
                <div class="detail-left">
                    <span class="detail-id">N° ${String(pokemon.id).padStart(3, '0')}</span>
                    <img class="detail-image" src="${imageUrl}" alt="${pokemon.name}" 
                         loading="lazy" decoding="async" width="200" height="200">
                    <div class="detail-types">${pokemon.types.map(t =>
                        `<span class="type-badge type-${t.type.name}">${t.type.name}</span>`
                    ).join('')}</div>
                    ${sprites.length > 1 ? `
                        <div class="sprites-gallery">
                            ${sprites.slice(1, 5).map(s => 
                                `<img src="${s.url}" alt="${s.name}" class="sprite-thumb" title="${s.name}">`
                            ).join('')}
                        </div>
                    ` : ''}
                </div>
                <div class="detail-right">
                    <h2 class="detail-name">${pokemon.name}</h2>
                    <p class="gen-info">${gen.name} (${gen.region})</p>
                    
                    <!-- Basic Info Grid -->
                    <div class="info-grid-4">
                        <div class="info-item">
                            <div class="info-label">Altura</div>
                            <div class="info-value">${height} m</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Peso</div>
                            <div class="info-value">${weight} kg</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Exp. Base</div>
                            <div class="info-value">${pokemon.base_experience || 'N/A'}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Total Stats</div>
                            <div class="info-value highlight">${totalStats}</div>
                        </div>
                    </div>
                    
                    <!-- Abilities -->
                    <div class="abilities-section">
                        <h3 class="abilities-title">Habilidades</h3>
                        <div class="abilities-list">
                            ${normalAbilities.map(a => `<span class="ability-badge">${a}</span>`).join('')}
                            ${hiddenAbility ? `<span class="ability-badge hidden">${hiddenAbility.ability.name.replace(/-/g, ' ')}</span>` : ''}
                        </div>
                    </div>
                    
                    <!-- Species Info -->
                    <div class="species-info-grid">
                        <div class="info-item">
                            <div class="info-label">Hábitat</div>
                            <div class="info-value small">${habitat}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Captura</div>
                            <div class="info-value">${captureRate}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Felicidad</div>
                            <div class="info-value">${baseHappiness}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Crecimiento</div>
                            <div class="info-value small">${growthRate}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Género</div>
                            <div class="info-value">${genderInfo}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Pasos Huevo</div>
                            <div class="info-value">${hatchSteps}</div>
                        </div>
                        <div class="info-item full-width">
                            <div class="info-label">Grupos Huevo</div>
                            <div class="info-value">${eggGroups}</div>
                        </div>
                    </div>
                    
                    <!-- Forms -->
                    <div class="forms-info">
                        <span class="forms-count">Formas: ${formsCount}</span>
                        <span class="moves-count">Movimientos: ${movesCount}</span>
                    </div>
                </div>
            </div>
            
            <!-- Stats Section -->
            <div class="stats-section">
                <h3 class="stats-title">Estadísticas Base</h3>
                <div class="stats-grid">
                    ${pokemon.stats.map(stat => {
                        const maxStat = 255;
                        const percentage = Math.round((stat.base_stat / maxStat) * 100);
                        const statColor = STAT_COLORS[stat.stat.name] || '#F59E0B';
                        const effortBadge = stat.effort > 0 ? `<span class="effort-badge">+${stat.effort} EV</span>` : '';
                        return `
                            <div class="stat-row">
                                <span class="stat-name">${stat.stat.name.replace('special-', 'Sp. ')}</span>
                                <div class="stat-bar">
                                    <div class="stat-fill" style="width: ${percentage}%; background: ${statColor};"></div>
                                </div>
                                <span class="stat-value">${stat.base_stat}</span>
                                ${effortBadge}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
            
            <!-- Species Description -->
            <div id="species-data-${pokemon.id}" class="species-data"></div>
        `;
    }

    // Fetch species data
    async function fetchSpeciesData(id) {
        try {
            const res = await fetch(`${CONFIG.API_URL}/pokemon-species/${id}`);
            return res.ok ? res.json() : null;
        } catch {
            return null;
        }
    }

    // Update detail with species data
    function updateDetailWithSpeciesData(data, id) {
        const container = document.getElementById(`species-data-${id}`);
        if (!container) return;

        const spanish = data.flavor_text_entries?.find(e => e.language.name === 'es');
        const entry = spanish?.flavor_text || data.flavor_text_entries?.find(e => e.language.name === 'en')?.flavor_text;

        if (entry) {
            container.innerHTML = `<p class="species-description">${entry.replace(/\f/g, ' ')}</p>`;
        }
    }

    // Optimized filter function
    function filterPokemon() {
        const search = elements.searchInput.value.toLowerCase().trim();
        const type = elements.typeFilter.value;

        state.currentSearch = search;
        state.currentType = type;

        state.displayedPokemon = state.allPokemon.filter(pokemon => {
            const matchesSearch = !search || 
                pokemon.name.toLowerCase().includes(search) || 
                String(pokemon.id).includes(search);
            const matchesType = !type || pokemon.types.some(t => t.type.name === type);
            return matchesSearch && matchesType;
        });

        renderPokemon();
    }

    // Debounced search
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Modal controls
    function closeModal() {
        elements.modal.style.display = 'none';
        elements.modal.classList.remove('active');
        document.body.classList.remove('modal-open');
    }

    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
