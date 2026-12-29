#[derive(PartialEq)]
struct Bidon {
    capacidad: i32,
    litros: i32,
}

impl Bidon {
    fn nuevo(capacidad: i32) -> Bidon {
        todo!("vacío, con esa capacidad")
    }

    fn llenar(&mut self) {
        self.litros = self.capacidad;
    }

    fn verter(&mut self, destino: &mut Bidon) -> i32 {
        todo!("lo que hay, o lo que entra")
    }
}