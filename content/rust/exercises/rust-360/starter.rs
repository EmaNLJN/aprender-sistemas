struct Vitrina {
    trofeos: i32,
}

impl Vitrina {
    fn sumar(&self, cuantos: i32) {
        self.trofeos = self.trofeos + cuantos;
    }
}