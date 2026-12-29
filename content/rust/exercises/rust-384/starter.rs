use std::fmt;

struct Dinero {
    centavos: i32,
}

impl fmt::Display for Dinero {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        todo!("pesos, coma y centavos")
    }
}