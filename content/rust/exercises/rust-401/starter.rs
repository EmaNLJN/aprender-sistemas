use std::fmt;

struct Cosa {
    nombre: String,
    tachada: bool,
}

struct Lista {
    cosas: Vec<Cosa>,
}

impl Lista {
    fn faltan(&self) -> usize {
        self.cosas.iter().filter(|cosa| !cosa.tachada).count()
    }
}

impl fmt::Display for Lista {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        todo!("numerada, con su marca, y cuánto falta")
    }
}

// Ya está hecha: arma una lista con esas cosas. La usan las pruebas.
fn lista_de(cosas: &[(&str, bool)]) -> Lista {
    Lista {
        cosas: cosas.iter().map(|(nombre, tachada)| Cosa { nombre: nombre.to_string(), tachada: *tachada }).collect(),
    }
}