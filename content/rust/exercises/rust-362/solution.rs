#[derive(PartialEq)]
struct Bidon {
    capacidad: i32,
    litros: i32,
}

impl Bidon {
    fn nuevo(capacidad: i32) -> Bidon {
        Bidon { capacidad: capacidad, litros: 0 }
    }

    fn llenar(&mut self) {
        self.litros = self.capacidad;
    }

    fn verter(&mut self, destino: &mut Bidon) -> i32 {
        let lugar = destino.capacidad - destino.litros;
        let pasan = if self.litros < lugar { self.litros } else { lugar };
        self.litros = self.litros - pasan;
        destino.litros = destino.litros + pasan;
        pasan
    }
}