use std::fmt;

struct Dinero {
    centavos: i32,
}

impl fmt::Display for Dinero {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "$ {},{:02}", self.centavos / 100, self.centavos % 100)
    }
}