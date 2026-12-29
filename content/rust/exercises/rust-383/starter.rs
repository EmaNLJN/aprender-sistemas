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
        todo!("tantas veces como se lo toque")
    }
}

impl Suena for Pava {
    fn sonido(&self) -> String {
        todo!("según esté hirviendo o no")
    }
}

// Ya está hecha: sirve para cualquier cosa que suene.
fn anunciar(cosa: &impl Suena) -> String {
    format!("Se escucha: {}", cosa.sonido())
}