import unittest,json
from scripts.prices import extract

class Pricing(unittest.TestCase):
    def read(self,**options):
        row={'@type':'Product','sku':'ABC','name':'PLA Plus 1 Kg',
             'offers':{'availability':'https://schema.org/InStock','priceCurrency':'TRY','price':'459.00'}}
        row['offers'].update(options.pop('offers',{}))
        row.update(options)
        return extract('<script type="application/ld+json">'+json.dumps(row)+'</script>',{'code':'ABC'})
    def test_real_offer(self):
        self.assertEqual(self.read(),(45900,'ok'))
    def test_out_of_stock(self):
        self.assertEqual(self.read(offers={'availability':'https://schema.org/OutOfStock'}),(None,'out'))
    def test_invalid_currency(self):
        self.assertRaises(ValueError,self.read,offers={'priceCurrency':'USD'})
    def test_sku_and_weight(self):
        self.assertRaises(ValueError,self.read,sku='B')
        self.assertRaises(ValueError,self.read,name='PLA 11 kg')
        self.assertRaises(ValueError,self.read,name='PETG 750 g')
        self.assertRaises(ValueError,self.read,weight={'value':750,'unitCode':'GRM'})
    def test_variants(self):
        def var(amount,status='InStock',mass=1000):
            return {'@type':'Product','weight':{'value':mass,'unitCode':'GRM'},
              'offers':{'price':amount,'priceCurrency':'TRY','availability':status}}
        self.assertEqual(self.read(hasVariant=[var(150,'OutOfStock'),var(320,mass=500),var(730),var(580.45)]),(58045,'ok'))
    def test_no_fake_free_offer(self):
        for n in ['0','bad','-1','nan']:
            self.assertRaises(ValueError,self.read,offers={'price':n})
if __name__=='__main__':unittest.main()
