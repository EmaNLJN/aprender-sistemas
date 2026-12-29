trait Suena {
    fn sonido(&self) -> String;
}

struct Timbre {
    veces: usize,
}

struct Pava {
    hirviendo: bool,
}

impl Suena for Timbre {
    fn sonido(&self) -> String {
        "¡ring!".repeat(self.veces)
    }
}

impl Suena for Pava {
    fn sonido(&self) -> String {
        if self.hirviendo { "fiuuu".to_string() } else { "…".to_string() }
    }
}

// Ya está hecha: sirve para cualquier cosa que suene.
fn anunciar(cosa: &impl Suena) -> String {
    format!("Se escucha: {}", cosa.sonido())
}