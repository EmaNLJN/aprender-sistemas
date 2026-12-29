struct Ascensor {
    piso: i32,
    ultimo: i32,
}

impl Ascensor {
    fn nuevo(ultimo: i32) -> Ascensor {
        Ascensor { piso: 0, ultimo: ultimo }
    }

    fn mover(&mut self, pisos: i32) -> i32 {
        self.piso = self.piso + pisos;
        if self.piso > self.ultimo {
            self.piso = self.ultimo;
        }
        if self.piso < 0 {
            self.piso = 0;
        }
        self.piso
    }
}