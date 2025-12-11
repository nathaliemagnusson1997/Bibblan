// ============================================
// GLOBALA VARIABLER
// ============================================

// Global variabel som lagrar alla böcker som hämtats från API:et
// Används för att kunna filtrera böckerna utan att göra nya API-anrop
let searchResults = [];

// Konstant som bestämmer hur många böcker som visas initialt
// Resten kan visas genom "Visa alla"-knappen
const DISPLAY_LIMIT = 50;

// ============================================
// FUNKTION 1: SÖKA EFTER BÖCKER
// ============================================

/**
 * Huvudfunktionen för att söka efter böcker via Open Library API.
 * Kallas när användaren klickar på sökknappen eller trycker Enter.
 */
async function searchBooks() {
  // Hämtar texten användaren skrivit i sökfältet och tar bort mellanslag i början/slutet
  const searchQuery = document.getElementById('search-input').value.trim();

  // Hämtar referenser till HTML-element som ska uppdateras
  const statusDiv = document.getElementById('status-msg'); // Visar meddelanden till användaren
  const resultsDiv = document.getElementById('results'); // Visar bokresultaten
  const filterContainer = document.getElementById('filter-container'); // Innehåller genre-filtret

  // Kontrollerar om användaren har skrivit något i sökfältet
  if (!searchQuery) {
    // Om tomt: visa felmeddelande och avbryt funktionen
    statusDiv.innerHTML = '<span class="error">Ange en sökterm.</span>';
    return; // Avbryter funktionen här
  }

  // Bygger upp URL:en för API-anropet till Open Library
  // encodeURIComponent() gör så att specialtecken hanteras korrekt i URL:en
  // fields-parametern specificerar vilka datafält vi vill ha tillbaka
  // limit=1000 betyder att vi vill ha maximalt 1000 resultat
  const searchUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(searchQuery)}&fields=key,title,author_name,first_publish_year,cover_i,subject&limit=1000`;

  // Återställer användargränssnittet inför ny sökning
  statusDiv.innerHTML = '<span class="loading">Söker...</span>'; // Visar laddningstext
  resultsDiv.innerHTML = ''; // Rensar tidigare sökresultat
  filterContainer.style.display = 'none'; // Döljer genre-filtret tills vi har resultat
  searchResults = []; // Tömmer den globala resultat-arrayen

  // Try-catch används för att hantera eventuella fel (t.ex. nätverksproblem)
  try {
    // Gör ett asynkront anrop till API:et och väntar på svar
    const response = await fetch(searchUrl);

    // Konverterar svaret från JSON-format till JavaScript-objekt
    const data = await response.json();

    // Loggar API-svaret i konsolen för felsökning (debugging)
    console.log('API Response:', data);
    console.log('First book example:', data.docs[0]); // Visar hur första boken ser ut

    // Kontrollerar om vi fick några resultat
    // data.docs är en array med alla böcker som hittades
    if (!data || !data.docs || data.docs.length === 0) {
      statusDiv.innerHTML = '<span class="error">Inga böcker hittades.</span>';
      return; // Avbryter funktionen om inga resultat
    }

    // Sparar alla hittade böcker i den globala variabeln
    // Nu kan vi filtrera dessa böcker utan att göra nya API-anrop
    searchResults = data.docs;

    // Anropar funktion som skapar genre-dropdown baserat på böckernas genrer
    populateGenreDropdown(searchResults);

    // Rensar statusmeddelandet (ingen "Söker..."-text längre)
    statusDiv.innerHTML = '';

    // Visar genre-filtret nu när vi har resultat
    filterContainer.style.display = 'block';

    // Visar böckerna på skärmen med den angivna gränsen (DISPLAY_LIMIT)
    renderBooks(searchResults, DISPLAY_LIMIT);

  } catch (error) {
    // Om något går fel (t.ex. inget internet), logga felet och visa meddelande
    console.error("Ett fel uppstod vid sökningen:", error);
    statusDiv.innerHTML = '<span class="error">Ett tekniskt fel uppstod. Kontrollera nätverket och konsolen.</span>';
  }
}

// ============================================
// FUNKTION 2: SKAPA GENRE-DROPDOWN
// ============================================

/**
 * Samlar unika genrer från sökresultatet och fyller dropdown-menyn.
 * Visar de 10 vanligaste genrerna sorterade efter hur ofta de förekommer.
 * @param {Array} books - Listan med böcker från API:et
 */
function populateGenreDropdown(books) {
  // Hämtar dropdown-elementet från HTML:en
  const genreSelect = document.getElementById('genre-select');

  // Återställer dropdown-menyn och lägger till standardvalet "Visa alla"
  genreSelect.innerHTML = '<option value="">Visa alla genrer</option>';

  // Map används för att räkna hur många gånger varje genre förekommer
  // Nyckel = genre-namnet, Värde = antal förekomster
  const genreCount = new Map();

  // Räknare för att se hur många böcker som faktiskt har genre-information
  let booksWithSubjects = 0;

  // Loopar igenom alla böcker för att samla genrer
  books.forEach(book => {
    // Kolla efter subjects (genrer) i olika möjliga fält i API-svaret
    // Vissa böcker har "subject", andra har "subject_facet"
    const subjects = book.subject || book.subject_facet || [];

    // Kontrollerar om boken har några genrer
    if (Array.isArray(subjects) && subjects.length > 0) {
      booksWithSubjects++; // Räknar upp böcker med genrer

      // Loopar igenom alla genrer för denna bok
      subjects.forEach(subject => {
        // Säkerställer att subject är en sträng
        if (typeof subject === 'string') {
          // Gör om till gemener (små bokstäver) och tar bort extra mellanslag
          const cleanedSubject = subject.toLowerCase().trim();

          // Filtrerar bort genrer som är för korta (< 2 tecken) eller för långa (> 80 tecken)
          if (cleanedSubject.length > 2 && cleanedSubject.length < 80) {
            // Ökar räknaren för denna genre
            // Om genren finns: öka med 1, annars börja på 1
            genreCount.set(cleanedSubject, (genreCount.get(cleanedSubject) || 0) + 1);
          }
        }
      });
    }
  });

  // Loggar statistik i konsolen för att se hur många genrer som hittades
  console.log(`Total books: ${books.length}`);
  console.log(`Books with subjects: ${booksWithSubjects}`);
  console.log(`Unique genres found: ${genreCount.size}`);

  // Om inga genrer hittades, visa ett informativt meddelande
  if (genreCount.size === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Inga genrer tillgängliga - prova en annan sökning';
    option.disabled = true; // Gör alternativet icke-valbart
    genreSelect.appendChild(option);
    console.warn('No subjects found. Try searching for more popular books.');
    return; // Avbryter funktionen här
  }

  // Konverterar Map till en array och sorterar efter popularitet
  const sortedGenres = Array.from(genreCount.entries()) // Gör om Map till array av [genre, antal]
    .sort((a, b) => b[1] - a[1]) // Sorterar i fallande ordning (mest populära först)
    .slice(0, 10) // Tar bara de 10 mest populära genrerna
    .map(entry => entry[0]); // Extraherar bara genre-namnet (inte antalet)

  console.log(`Showing top ${sortedGenres.length} most common genres`);

  // Loopar igenom de sorterade genrerna och skapar option-element
  sortedGenres.forEach(genre => {
    // Skapar ett nytt <option>-element för dropdown-menyn
    const option = document.createElement('option');
    option.value = genre; // Värdet som används vid filtrering

    const count = genreCount.get(genre); // Hämtar antal förekomster

    // Skapar texten som visas i dropdown:
    // Stor första bokstav + antal förekomster inom parentes
    option.textContent = `${genre.charAt(0).toUpperCase() + genre.slice(1)} (${count})`;

    // Lägger till option-elementet i dropdown-menyn
    genreSelect.appendChild(option);
  });

  console.log(`Successfully loaded ${sortedGenres.length} genres into dropdown`);
}

// ============================================
// FUNKTION 3: FILTRERA BÖCKER
// ============================================

/**
 * Filtrerar den globala listan av böcker baserat på vald genre i dropdown.
 * Anropas när användaren väljer en genre från dropdown-menyn.
 */
function filterBooks() {
  // Hämtar det valda värdet från genre-dropdown (tom sträng = visa alla)
  const filterGenre = document.getElementById('genre-select').value;

  console.log('Filtering by genre:', filterGenre);

  // Filtrerar böckerna baserat på vald genre
  const filtered = searchResults.filter(book => {
    // Om "Visa alla genrer" är valt (tom sträng), inkludera alla böcker
    if (!filterGenre) return true;

    // Hämtar bokens genrer (subjects) från olika möjliga fält
    const subjects = book.subject || book.subject_facet || [];

    // Kontrollerar om subjects är en array
    if (Array.isArray(subjects)) {
      // some() returnerar true om MINST EN genre matchar filterGenre
      return subjects.some(subject => {
        // Kontrollerar att subject är en sträng
        if (typeof subject === 'string') {
          // Jämför genre (i gemener, utan extra mellanslag) med filterGenre
          return subject.toLowerCase().trim() === filterGenre;
        }
        return false; // Om inte en sträng, matchar inte
      });
    }

    return false; // Om subjects inte är en array, matchar inte
  });

  console.log(`Filtered results: ${filtered.length} books`);

  // Visar de filtrerade böckerna med den angivna gränsen
  renderBooks(filtered, DISPLAY_LIMIT);
}

// ============================================
// FUNKTION 4: VISA BÖCKER PÅ SKÄRMEN
// ============================================

/**
 * Renderar (ritar ut) böckerna på skärmen i form av kort.
 * @param {Array} booksToRender - Listan med böcker som ska visas
 * @param {number} [limit] - (Valfritt) Maximalt antal böcker att visa initialt
 */
function renderBooks(booksToRender, limit) {
  // Hämtar HTML-element där resultat ska visas
  const resultsDiv = document.getElementById('results');
  const countDisplay = document.getElementById('count-display');

  // Rensar tidigare innehåll
  resultsDiv.innerHTML = '';

  // Räknar totala antalet böcker i listan
  const totalCount = booksToRender.length;
  let booksToDisplay = booksToRender; // Böckerna som faktiskt ska visas
  let currentlyShownCount; // Antalet böcker som visas nu

  // Tillämpar begränsningen om det finns fler böcker än limit
  if (limit && totalCount > limit) {
    // slice() tar de första X böckerna från arrayen
    booksToDisplay = booksToRender.slice(0, limit);
    currentlyShownCount = booksToDisplay.length;
  } else {
    // Om färre än limit, visa alla
    currentlyShownCount = totalCount;
  }

  // Uppdaterar texten som visar antal träffar
  countDisplay.innerText = `Visar ${currentlyShownCount} av ${totalCount} träffar.`;

  // Om inga böcker matchar filtret, visa meddelande
  if (totalCount === 0) {
    resultsDiv.innerHTML = '<p>Inga böcker matchar filtret.</p>';
    return;
  }

  console.log(`Rendering ${currentlyShownCount} books`);

  // Loopar igenom alla böcker som ska visas och skapar ett kort för varje bok
  booksToDisplay.forEach(book => {
    // Skapar ett div-element som kommer innehålla bokkortet
    const card = document.createElement('div');
    card.className = 'book-item'; // CSS-klass för styling

    // Bygger HTML för omslagsbilden
    let imgHtml = '';
    if (book.cover_i) {
      // Om boken har en omslags-ID, visa bilden från Open Library
      // onerror gör att bilden döljs om den inte kan laddas
      imgHtml = `<img src="https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg" alt="Omslag" onerror="this.style.display='none'">`;
    } else {
      // Om ingen bild finns, visa en färgad placeholder-box
      imgHtml = `<div style="width: 100%; height: 280px; background: linear-gradient(135deg, #d7ccc8 0%, #bcaaa4 100%); display: flex; align-items: center; justify-content: center; color: #5d4037; font-size: 0.9em; text-align: center; padding: 20px;">Ingen omslagsbild</div>`;
    }

    // Hanterar författarnamn
    // join(', ') sammanfogar flera författare med komma och mellanslag
    const authorText = book.author_name ? book.author_name.join(', ') : 'Okänd författare';

    // Hanterar publiceringsår
    const yearText = book.first_publish_year ? book.first_publish_year : 'Okänt år';

    // Bygger HTML för genretaggar (subjects)
    let subjectsHtml = '';
    const subjects = book.subject || book.subject_facet || [];
    if (subjects.length > 0) {
      // Tar bara de första 5 genrerna för att inte överbelasta kortet
      const topSubjects = subjects.slice(0, 5);

      // map() skapar en HTML-sträng för varje genre, join('') sammanfogar dem
      subjectsHtml = `<div class="book-subjects">
                ${topSubjects.map(sub => `<span class="subject-tag">${sub}</span>`).join('')}
            </div>`;
    }

    // Skapar länk till boken på Open Library
    const bookLink = `https://openlibrary.org${book.key}`;

    // Sätter ihop all HTML för bokkortet
    // Används template literals (` `) för att kunna inkludera variabler
    card.innerHTML = `
      ${imgHtml}
      <div class="book-info">
        <h3><a href="${bookLink}" target="_blank">${book.title}</a></h3>
        <p><strong>Författare:</strong> ${authorText}</p>
        <p><strong>Publicerad:</strong> ${yearText}</p>
        ${subjectsHtml}
      </div>
    `;

    // Lägger till det färdiga bokkortet i resultat-diven
    resultsDiv.appendChild(card);
  });

  // Om det finns fler böcker än limit, skapa en "Visa alla"-knapp
  if (limit && totalCount > limit) {
    const remainingCount = totalCount - limit; // Beräknar antal dolda böcker

    // Skapar en button-element
    const showAllButton = document.createElement('button');
    showAllButton.textContent = `Visa alla ${remainingCount} kvarvarande träffar`;

    // CSS-inställningar för att knappen ska spänna över hela bredden
    showAllButton.style.gridColumn = '1 / -1';
    showAllButton.style.margin = '20px auto';

    // onclick-händelse som visar alla böcker (utan limit)
    showAllButton.onclick = () => renderBooks(booksToRender);

    // Lägger till knappen i resultat-diven
    resultsDiv.appendChild(showAllButton);
  }
}

// ============================================
// EVENT LISTENERS (HÄNDELSELYSSNARE)
// ============================================

// Väntar tills hela HTML-dokumentet har laddats innan kod körs
document.addEventListener('DOMContentLoaded', () => {
  // Hämtar sökfältet
  const searchInput = document.getElementById('search-input');

  // Kontrollerar att elementet finns
  if (searchInput) {
    // Lägger till en händelselyssnare för tangenttryckningar
    searchInput.addEventListener('keypress', function(event) {
      // Om användaren trycker på Enter-tangenten
      if (event.key === 'Enter') {
        searchBooks(); // Starta sökningen
      }
    });
  }

  // Loggar att skriptet har laddats korrekt (för debugging)
  console.log('Book search loaded successfully!');
});
