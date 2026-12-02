import { backendFacade } from '../services/BackendFacade'
import { useEffect, useState } from 'react'
import MovieList from '../components/MovieList'
import './Home.css'

type Movie = {
    genre: string
    status: string
}

function Home() {
    const [fromDate, setFromDate] =
        useState('')

    const [toDate, setToDate] =
        useState('')
    const [inputTitle, setInputTitle] = useState('')
    const [genre, setGenre] = useState('')
    const [genreOptions, setGenreOptions] = useState<string[]>([])

    // Load movie genres dynamically from the DB
    useEffect(() => {
        const fetchGenreOptions = async () => {
            const movies = await backendFacade.getAllMovies() as Movie[]
            const movieGenreOptions = movies
                .map((movie) => movie.genre.trim())
                .filter(Boolean)

            setGenreOptions([...new Set(movieGenreOptions)].sort((first, second) =>
                first.localeCompare(second),
            ))
        }

        fetchGenreOptions().catch((error: unknown) => {
            console.error('Failed to load movie GenreOptions:', error)
            setGenreOptions([])
        })
    }, [])

    return (
        <section className="home-page" aria-labelledby="home-title">
            <div className="movie-filters">
                <div className="movie-date-filter">
                    <p className="movie-date-filter-title">Filter by show date</p>
                    <div className="movie-date-fields">
                        <div>
                            <label htmlFor="movie-show-date-from">From</label>
                            <input
                                id="movie-show-date-from"
                                type="date"
                                value={fromDate}
                                onChange={(event) =>
                                    setFromDate(
                                        event.target.value
                                    )
                                }
                            />
                        </div>
                        <div>
                            <label htmlFor="movie-show-date-to">To</label>
                            <input
                                id="movie-show-date-to"
                                type="date"
                                value={toDate}
                                onChange={(event) =>
                                    setToDate(
                                        event.target.value
                                    )
                                }
                            />
                        </div>
                    </div>
                </div>
                <div className="movie-filter-main">
                    <div className="movie-search">
                        <label htmlFor="movie-search-input">Search movies</label>
                        <input
                            id="movie-search-input"
                            type="search"
                            value={inputTitle}
                            onChange={(event) => setInputTitle(event.target.value)}
                            placeholder="Search by title"
                        />
                    </div>
                    <div className="movie-genre-filter">
                        <label htmlFor="movie-genre-select">Filter by genre</label>
                        <select
                            id="movie-genre-select"
                            value={genre}
                            onChange={(event) => setGenre(event.target.value)}
                        >
                            <option value="">All genres</option>
                            {genreOptions.map((movieGenre) => (
                                <option key={movieGenre} value={movieGenre}>
                                    {movieGenre}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>
            <MovieList
                input={inputTitle}
                genre={genre}
                fromDate={fromDate}
                toDate={toDate}
            />
        </section>
    )
}

export default Home
